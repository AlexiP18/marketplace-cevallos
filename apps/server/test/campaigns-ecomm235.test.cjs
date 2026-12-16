const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('reflect-metadata');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const rules = require('../src/plugins/campaigns/campaign-rules');
const { apportionShipping } = require('../src/plugins/marketplace/marketplace-strategies');
const { campaignWorkshopDiscount, campaignWorkshopFreeShipping, CAMPAIGN_SHIPPING_PRIORITY } = require('../src/plugins/campaigns/promotion-actions');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-235: fechas de la campaña en Ecuador, con el día de fin completo', () => {
    const now = new Date('2026-12-16T12:00:00Z');
    const ok = rules.validateCampaign({ name: '  Navidad   2026 ', percent: 15, freeShippingMinimum: 6000, startsOn: '2026-12-20', endsOn: '2026-12-31' }, now);
    assert.deepEqual(ok.value, {
        name: 'Navidad 2026', percent: 15, freeShippingMinimum: 6000,
        startsAt: new Date('2026-12-20T05:00:00Z'), endsAt: new Date('2027-01-01T05:00:00Z'),
    });
    assert.equal(rules.ecuadorDay(ok.value.startsAt), '2026-12-20');
    assert.equal(rules.ecuadorDay(new Date(ok.value.endsAt.getTime() - 1)), '2026-12-31');
    // Un solo día: empieza y termina el mismo día.
    assert.ok('value' in rules.validateCampaign({ name: 'Día del padre', percent: 10, startsOn: '2027-06-20', endsOn: '2027-06-20' }, now));
});

test('ECOMM-235: errores de la campaña en español', () => {
    const now = new Date('2026-12-16T12:00:00Z');
    const base = { name: 'Navidad', percent: 15, freeShippingMinimum: null, startsOn: '2026-12-20', endsOn: '2026-12-31' };
    const error = input => rules.validateCampaign({ ...base, ...input }, now).error;
    assert.match(error({ name: 'N' }), /nombre/);
    assert.match(error({ percent: 0 }), /1 % a 90 %/);
    assert.match(error({ percent: 12.5 }), /enteros/);
    assert.match(error({ percent: null }), /descuento, un envío gratis o ambos/);
    assert.match(error({ freeShippingMinimum: -1 }), /monto mínimo/);
    assert.match(error({ startsOn: '2026-02-30' }), /fechas/);
    assert.match(error({ endsOn: '2026-12-19' }), /anterior/);
    assert.match(error({ startsOn: '2026-12-01', endsOn: '2026-12-15' }), /ya pasó/);
    assert.match(error({ endsOn: '2027-06-01' }), /120 días/);
    // Envío gratis sin descuento, y envío gratis en toda compra (mínimo 0).
    assert.ok('value' in rules.validateCampaign({ ...base, percent: null, freeShippingMinimum: 0 }, now));
    // Al editar no se exige que la fecha de inicio sea futura.
    assert.ok('value' in rules.validateCampaign({ ...base, startsOn: '2026-12-01' }));
});

test('ECOMM-235: estado de la campaña', () => {
    const now = new Date('2026-12-21T00:00:00Z');
    const campaign = { enabled: true, startsAt: new Date('2026-12-20T05:00:00Z'), endsAt: new Date('2027-01-01T05:00:00Z') };
    assert.equal(rules.campaignStatus(campaign, now), 'ACTIVE');
    assert.equal(rules.campaignStatus({ ...campaign, enabled: false }, now), 'PAUSED');
    assert.equal(rules.campaignStatus(campaign, new Date('2026-12-19T00:00:00Z')), 'SCHEDULED');
    assert.equal(rules.campaignStatus({ ...campaign, enabled: false }, new Date('2027-01-01T05:00:00Z')), 'ENDED');
});

test('ECOMM-235: el descuento solo cae en las líneas de los talleres sumados', () => {
    // `execute` recibe los argumentos como los guarda la promoción: una lista de nombre y valor en texto.
    const args = [{ name: 'discount', value: '15' }, { name: 'channelIds', value: JSON.stringify(['4', '7']) }];
    const ctx = { channel: { pricesIncludeTax: true } };
    const line = sellerChannelId => ({ sellerChannelId, unitPriceWithTax: 4000, unitPrice: 3478 });
    const run = (orderLine, list = args) => campaignWorkshopDiscount.execute(ctx, orderLine, list, {}, {});
    assert.equal(run(line(4)), -600);
    assert.equal(run(line(5)), 0);
    assert.equal(run(line(undefined)), 0);
    assert.equal(run(line(4), [{ name: 'discount', value: '15' }, { name: 'channelIds', value: 'no es JSON' }]), 0);
    // Sin talleres sumados, ninguna línea tiene descuento.
    assert.equal(run(line(4), [{ name: 'discount', value: '15' }, { name: 'channelIds', value: '[]' }]), 0);
});

test('ECOMM-235: envío gratis solo en la parte de los talleres sumados', () => {
    const joined = new Set(['4']);
    // Envío aparte: el taller 4 cubre su parte ($3); el 5 la cobra ($4).
    assert.equal(rules.freeShippingDiscount({ price: 700, joined, separate: new Map([['4', 300], ['5', 400]]), community: null }), 300);
    // Todos sumados: el envío completo, aunque el reparto comunitario deje centavos.
    assert.equal(rules.freeShippingDiscount({ price: 500, joined: new Set(['4', '5', '6']), separate: new Map(), community: { total: 500, channelIds: ['4', '5', '6'] } }), 500);
    // Comunitario de $5 entre 3: la parte igual (166) no depende de quién consolide; los 2 centavos los paga el comprador.
    assert.equal(rules.freeShippingDiscount({ price: 500, joined: new Set(['4', '5']), separate: new Map(), community: { total: 500, channelIds: ['4', '5', '6'] } }), 332);
    // Envío mixto: comunitario de 4 y 5 ($6) y aparte del 6 ($2.50); se sumaron 4 y 6.
    assert.equal(rules.freeShippingDiscount({ price: 850, joined: new Set(['4', '6']), separate: new Map([['6', 250]]), community: { total: 600, channelIds: ['4', '5'] } }), 550);
    // Ninguno sumado.
    assert.equal(rules.freeShippingDiscount({ price: 700, joined: new Set(['9']), separate: new Map([['4', 300], ['5', 400]]), community: null }), 0);
});

test('ECOMM-235: el envío gratis no deja el envío en negativo y se aplica después de otros envíos gratis', async () => {
    const ctx = { channel: { pricesIncludeTax: true } };
    const args = [{ name: 'channelIds', value: JSON.stringify(['6']) }];
    // Sin el servicio de envío (envío anterior): gratis solo si todos los talleres del carrito se sumaron.
    const order = channels => ({ type: 'Aggregate', lines: channels.map(sellerChannelId => ({ sellerChannelId })) });
    const line = remaining => ({ listPriceIncludesTax: true, priceWithTax: 250, price: 250, discountedPriceWithTax: remaining, discountedPrice: remaining });
    const run = (shippingLine, channels) => campaignWorkshopFreeShipping.execute(ctx, shippingLine, order(channels), args, {}, {});
    assert.equal(await run(line(250), [6]), -250);
    assert.equal(await run(line(250), [6, 4]), 0);
    // Otra promoción ya regaló el envío (o parte): la campaña solo descuenta lo que queda.
    assert.equal(await run(line(0), [6]), 0);
    assert.equal(await run(line(100), [6]), -100);
    assert.equal(await run(line(-50), [6]), 0);
    // Pedido de un taller: nunca, el reparto lo hace la reserva.
    assert.equal(await campaignWorkshopFreeShipping.execute(ctx, line(250), { type: 'Seller', lines: [{ sellerChannelId: 6 }] }, args, {}, {}), 0);
    assert.equal(campaignWorkshopFreeShipping.priorityValue, CAMPAIGN_SHIPPING_PRIORITY);
    assert.ok(CAMPAIGN_SHIPPING_PRIORITY > 0, 'después de `free_shipping` (prioridad 0)');
    const service = read('src/plugins/campaigns/services/campaign.service.ts');
    assert.match(service, /campaign\.promotionId = await create\(this\.discountName\(campaign\), \[ALWAYS\]/, 'Vendure exige una condición sin código');
    assert.match(service, /CAMPAIGN_SHIPPING_PRIORITY,\n            \);/);
});

test('ECOMM-235: al reservar, los talleres sumados quedan con envío cero y el resto se reparte entre los demás', () => {
    const shares = new Map([['4', 300], ['5', 400]]);
    // Sin campaña, como antes: proporcional y los centavos al último.
    assert.deepEqual([...apportionShipping(700, ['4', '5'], shares, 700)], [['4', 300], ['5', 400]]);
    assert.deepEqual([...apportionShipping(350, ['4', '5'], shares, 700)], [['4', 150], ['5', 200]]);
    // El taller 4 se sumó: el carrito cobró solo los $4 del 5.
    assert.deepEqual([...apportionShipping(400, ['4', '5'], shares, 700, new Set(['4']))], [['4', 0], ['5', 400]]);
    // Comunitario de $5 entre 3 con 4 y 5 sumados: el 6 paga 166 más los 2 centavos sobrantes.
    const community = new Map([['4', 168], ['5', 166], ['6', 166]]);
    assert.deepEqual([...apportionShipping(168, ['4', '5', '6'], community, 500, new Set(['4', '5']))], [['4', 0], ['5', 0], ['6', 168]]);
    // Todos sumados: el total cobrado es cero y nadie recibe envío.
    assert.deepEqual([...apportionShipping(0, ['4', '5'], shares, 700, new Set(['4', '5']))], [['4', 0], ['5', 0]]);
    // La suma siempre es el total cobrado.
    for (const total of [0, 1, 399, 401, 999]) {
        const result = apportionShipping(total, ['4', '5', '6'], new Map([['4', 100], ['5', 333], ['6', 250]]), 683, new Set(['5']));
        assert.equal([...result.values()].reduce((sum, value) => sum + value, 0), total);
        assert.equal(result.get('5'), 0);
    }
});

test('ECOMM-235: piezas registradas y página del dashboard', () => {
    const plugin = read('src/plugins/campaigns/campaigns.plugin.ts');
    assert.match(plugin, /promotionActions\.push\(campaignWorkshopDiscount, campaignWorkshopFreeShipping\)/);
    assert.match(plugin, /exports: \[CampaignService\]/);
    assert.match(read('src/vendure-config.ts'), /CampaignsPlugin,/);
    assert.match(read('src/plugins/marketplace/marketplace-strategies.ts'), /freeShippingChannels\(ctx, aggregate\)/);
    assert.match(read('src/plugins/multivendor/dashboard/superadmin-scope.ts'), /'\/campaigns'/);
    const resolver = read('src/plugins/campaigns/api/campaigns.resolver.ts');
    for (const mutation of ['createSeasonCampaign', 'updateSeasonCampaign', 'setSeasonCampaignEnabled', 'deleteSeasonCampaign']) {
        assert.match(resolver, new RegExp(`@Allow\\(Permission\\.SuperAdmin\\) @Transaction\\(\\) @Mutation\\(\\)\\n    ${mutation}`));
    }
    assert.match(resolver, /@Allow\(Permission\.UpdateSeller\) @Transaction\(\) @Mutation\(\)\n    decideSeasonCampaign/);
    assert.match(read('src/plugins/campaigns/dashboard/index.tsx'), /addSectionMenuItems\('multivendor', \[campaignsMenuItem\]\)/);
    const page = read('src/plugins/campaigns/dashboard/campaigns-page.tsx');
    assert.match(page, /aria-busy=\{busy/);
    assert.match(page, /motion-reduce:animate-none/);
    const migration = read('src/migrations/1791781800000-add-season-campaigns.ts');
    assert.match(migration, /CREATE UNIQUE INDEX "IDX_season_campaign_workshop_unique"/);
});
