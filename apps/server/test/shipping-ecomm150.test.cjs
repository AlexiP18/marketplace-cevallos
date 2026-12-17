const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { validCoverage, coverageMatch, nextInRotation } = require('../src/plugins/shipping/shipping-rules');
const { cantonsOf, CANTONS_BY_PROVINCE } = require('../src/plugins/shipping/ecuador-places');
const { MarketplaceShippingService } = require('../src/plugins/shipping/services/marketplace-shipping.service');
const { CommunityShipmentService } = require('../src/plugins/shipping/services/community-shipment.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-150: los cantones de cada provincia salen de la lista de direcciones del checkout', () => {
    assert.equal(Object.keys(CANTONS_BY_PROVINCE).length, 24);
    assert.equal(Object.values(CANTONS_BY_PROVINCE).flat().length, 221);
    assert.ok(cantonsOf('Tungurahua').includes('San Pedro de Pelileo'));
    assert.ok(cantonsOf('pichincha').includes('Quito'));
    assert.deepEqual(cantonsOf('Atlántida'), []);
});

test('ECOMM-150: la cobertura acepta provincias y cantones del Ecuador, sin repetidos, con costo o gratis', () => {
    assert.deepEqual(validCoverage([
        { province: 'Tungurahua', canton: 'cevallos', price: 0, days: ' El mismo día ' },
        { province: 'tungurahua', canton: null, price: 250, days: '' },
        { province: 'Pichincha', canton: 'Quito', price: 450 },
    ], cantonsOf), [
        { province: 'tungurahua', canton: 'Cevallos', price: 0, days: 'El mismo día' },
        { province: 'tungurahua', canton: null, price: 250, days: '' },
        { province: 'pichincha', canton: 'Quito', price: 450, days: '' },
    ]);
    assert.throws(() => validCoverage([{ province: 'Tungurahua', canton: 'Quito', price: 0 }], cantonsOf), /El cantón no es de Tungurahua/);
    assert.throws(() => validCoverage([{ province: 'Lima', canton: null, price: 0 }], cantonsOf), /Elige una provincia del Ecuador/);
    assert.throws(() => validCoverage([{ province: 'Azuay', canton: null, price: 0 }, { province: 'azuay', canton: '', price: 100 }], cantonsOf), /Toda la provincia de Azuay está repetido/);
    assert.throws(() => validCoverage([{ province: 'Azuay', canton: null, price: 100001 }], cantonsOf), /entre 0 \(gratis\) y 1000 dólares/);
    assert.throws(() => validCoverage([{ province: 'Azuay', canton: null, price: 1.5 }], cantonsOf), /entre 0 \(gratis\) y 1000 dólares/);
});

test('ECOMM-150: el cantón exacto manda sobre la provincia entera', () => {
    const coverage = [{ province: 'tungurahua', canton: 'Cevallos', price: 0, days: 'Hoy' }, { province: 'tungurahua', canton: null, price: 250, days: '1 día' }];
    assert.deepEqual(coverageMatch(coverage, { province: 'Tungurahua', city: 'CEVALLOS' }), coverage[0]);
    assert.deepEqual(coverageMatch(coverage, { province: 'Tungurahua', city: 'Ambato' }), coverage[1]);
    assert.equal(coverageMatch(coverage, { province: 'Pichincha', city: 'Quito' }), null);
    assert.equal(coverageMatch([], { province: 'Tungurahua', city: 'Ambato' }), null);
});

test('ECOMM-150: el checkout ofrece la entrega propia solo en su cobertura, con su costo; sin cobertura, la tarifa por zona', async () => {
    const rate = zone => ({ zone, includedKg: 2, basePrice: 300, extraKgPrice: 100, days: 'Tarifa' });
    const own = { id: 7, kind: 'OWN_DELIVERY', name: 'Entrega propia', service: '', logo: null, rates: [rate('LOCAL'), rate('PROVINCIAL'), rate('NACIONAL')], offered: true,
        coverage: [{ province: 'tungurahua', canton: 'Cevallos', price: 0, days: 'Hoy' }, { province: 'tungurahua', canton: null, price: 250, days: '1 día' }] };
    const courier = { id: 1, kind: 'COURIER', name: 'Servientrega', service: '', logo: null, rates: [rate('LOCAL'), rate('PROVINCIAL'), rate('NACIONAL')], offered: true, coverage: [] };
    const service = Object.create(MarketplaceShippingService.prototype);
    let carriers = [own, courier];
    Object.assign(service, {
        groups: async () => new Map([['4', [{ quantity: 1, pairWeightKg: 1 }]]]),
        workshops: async () => new Map([['4', { channelId: '4', name: 'Wonderland', slug: 'w', communityShipping: false }]]),
        baseCarriers: async () => [],
        settingsFor: async () => ({ originProvince: 'Tungurahua', originCanton: 'Cevallos', defaultPairWeightKg: 1 }),
        carriersFor: async () => carriers,
        readChoices: () => null,
    });
    const options = async (province, city) => (await service.quote({}, { shippingAddress: { province, city } })).groups[0].options.map(item => [item.name, item.price, item.days]);
    assert.deepEqual(await options('Tungurahua', 'Cevallos'), [['Entrega propia', 0, 'Hoy'], ['Servientrega', 300, 'Tarifa']], 'gratis en su cantón');
    assert.deepEqual(await options('Tungurahua', 'Ambato'), [['Entrega propia', 250, '1 día'], ['Servientrega', 300, 'Tarifa']]);
    assert.deepEqual(await options('Pichincha', 'Quito'), [['Servientrega', 300, 'Tarifa']], 'fuera de su cobertura no se ofrece');
    carriers = [{ ...own, coverage: [] }, courier];
    assert.deepEqual(await options('Pichincha', 'Quito'), [['Entrega propia', 300, 'Tarifa'], ['Servientrega', 300, 'Tarifa']], 'sin cobertura, la tarifa por zona');
});

test('ECOMM-150: el turno rotativo sigue un orden fijo y se sabe quién va después', async () => {
    const attached = [{ channelId: '3' }, { channelId: '4' }, { channelId: '5' }];
    assert.deepEqual(nextInRotation(attached, new Set(['3'])), { member: attached[1], newRound: false });
    assert.deepEqual(nextInRotation(attached, new Set(['3', '4', '5'])), { member: attached[0], newRound: true });
    assert.equal(nextInRotation([], new Set()), null);

    const saved = [];
    const repo = {
        query: async sql => {
            if (sql.includes('pg_advisory_xact_lock')) return [];
            if (sql.includes('FROM seller_profile WHERE status')) return [{ channelId: 3, workshop: 'GUSMAR' }, { channelId: 4, workshop: 'Wonderland' }, { channelId: 5, workshop: 'Rossy' }];
            if (sql.includes('max(round)')) return [{ round: 2 }];
            return [];
        },
        findOne: async () => null,
        find: async () => [{ channelId: 3, createdAt: new Date('2026-11-27T10:00:00Z') }],
        save: async value => (saved.push(value), value),
    };
    const community = new CommunityShipmentService({ getRepository: () => repo });
    const chosen = await community.assignTurn({}, 99, { channelId: '9', workshop: 'Respaldo' });
    assert.equal(chosen.channelId, '4', 'el siguiente sin turno en el ciclo, no al azar');
    assert.deepEqual([saved[0].round, saved[0].channelId], [2, 4]);
    const rotation = await community.rotation({ channelId: 5 });
    assert.deepEqual([rotation.next.channelId, rotation.next.workshop, rotation.next.isCurrentChannel], ['4', 'Wonderland', false]);
    assert.doesNotMatch(read('src/plugins/shipping/services/community-shipment.service.ts'), /randomInt/);
});

test('ECOMM-150: Envíos por pestañas, cobertura de la entrega propia y turno en el interruptor', () => {
    const page = read('src/plugins/shipping/dashboard/shipping-page.tsx');
    assert.match(page, /const TAB_LABELS: Record<ShippingTab, string> = \{ calculator: 'Calculadora', courier: 'Operadoras courier', bus: 'Cooperativas de bus', own: 'Entrega propia' \};/);
    // ECOMM-198: el almacén elige su cantón en «Envías desde». ECOMM-203: el superadministrador ya no elige cualquier
    // provincia de origen: es siempre Tungurahua y solo elige el cantón.
    assert.match(page, /<BaseOriginSelect value=\{baseOrigin\} onChange=\{setBaseOrigin\} \/>/);
    assert.match(page, /function BaseOriginSelect[\s\S]*\{ORIGIN_PROVINCE\}[\s\S]*TUNGURAHUA_CANTONS\.map/);
    assert.match(page, /<PlaceSelect id="destination" label="Destino" value=\{destination\} onChange=\{setDestination\} \/>/);
    assert.match(page, /\{cantonsOf\(row\.province\)\.map\(item => <option key=\{item\} value=\{item\}>\{item\}<\/option>\)\}/, 'los cantones dependen de la provincia');
    assert.match(page, /<TabsContent value="calculator"[^>]*>\s*<CalculatorTab carriers=\{offered\}[^>]*\/>\s*<\/TabsContent>\s*<TabsContent value="courier"/, 'calculadora y costos referenciales en la primera pestaña');
    assert.match(page, /function CalculatorTab[\s\S]*<ReferenceTable carriers=\{carriers\}/);
    assert.match(page, /data-next-turn/);
    assert.match(page, /role="tooltip"[^>]*group-hover:visible/, 'la explicación aparece al pasar el cursor');
    assert.doesNotMatch(page, /function RotationCard/, 'sin el bloque de turnos');
    assert.match(read('src/plugins/shipping/api/shipping.graphql.ts'), /saveOwnDeliveryCoverage\(carrierId: ID!, coverage: \[ShippingCoverageAreaInput!\]!\): WarehouseShipping!/);
    assert.match(read('src/migrations/1791779600000-own-delivery-coverage.ts'), /ADD COLUMN "coverage" jsonb/);
});
