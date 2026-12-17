const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const rules = require('../src/plugins/shipping/shipping-rules');
const { BASE_CARRIERS } = require('../src/plugins/shipping/base-carriers');

const cevallos = { province: 'Tungurahua', canton: 'Cevallos' };

test('la zona depende de la distancia desde el origen del almacén (ECOMM-118)', () => {
    assert.equal(rules.shippingZone(cevallos, { province: 'Tungurahua', city: 'Cevallos' }), 'LOCAL');
    assert.equal(rules.shippingZone(cevallos, { province: 'tungurahua', city: 'Ambato' }), 'PROVINCIAL');
    assert.equal(rules.shippingZone(cevallos, { province: 'Cotopaxi', city: 'Latacunga' }), 'REGIONAL');
    assert.equal(rules.shippingZone(cevallos, { province: 'Chimborazo', city: 'Riobamba' }), 'REGIONAL');
    assert.equal(rules.shippingZone(cevallos, { province: 'Pichincha', city: 'Quito' }), 'NACIONAL');
    assert.equal(rules.shippingZone(cevallos, { province: 'Guayas', city: 'Guayaquil' }), 'NACIONAL');
    assert.equal(rules.shippingZone(cevallos, { province: 'Galápagos', city: 'Puerto Ayora' }), 'GALAPAGOS');
    assert.equal(rules.shippingZone(cevallos, { province: 'Provincia de Santo Domingo', city: 'Santo Domingo' }), 'NACIONAL');
    assert.equal(rules.shippingZone({ province: 'Pichincha', canton: 'Quito' }, { province: 'Santo Domingo', city: 'x' }), 'REGIONAL', 'alias de provincia');
    assert.equal(rules.shippingZone(cevallos, { province: 'Desconocida', city: '' }), 'NACIONAL', 'una provincia desconocida no cobra de menos');
    assert.equal(rules.ECUADOR_PROVINCES.length, 24);
});

test('el costo suma el precio base y cada kg adicional o fracción', () => {
    const rates = [{ zone: 'NACIONAL', includedKg: 2, basePrice: 550, extraKgPrice: 140, days: '2 días' }];
    assert.equal(rules.shippingCost(rates, 'NACIONAL', 1), 550);
    assert.equal(rules.shippingCost(rates, 'NACIONAL', 2), 550);
    assert.equal(rules.shippingCost(rates, 'NACIONAL', 2.2), 690, 'la fracción cuenta como kg');
    assert.equal(rules.shippingCost(rates, 'NACIONAL', 5), 970);
    assert.equal(rules.shippingCost(rates, 'GALAPAGOS', 1), null, 'sin tarifa no llega a la zona');
    assert.equal(rules.linesWeight([{ quantity: 2, pairWeightKg: 1.3 }, { quantity: 1, pairWeightKg: null }], 1), 3.6);
});

test('envío comunitario solo con dos o más talleres y todos adscritos', () => {
    assert.equal(rules.usesCommunityShipping([{ communityShipping: true }, { communityShipping: true }]), true);
    assert.equal(rules.usesCommunityShipping([{ communityShipping: true }, { communityShipping: false }]), false);
    assert.equal(rules.usesCommunityShipping([{ communityShipping: true }]), false, 'un solo taller paga su propio envío');
});

test('ECOMM-160: el envío comunitario se reparte en partes iguales y la suma es exacta', () => {
    const shares = rules.apportionEqually(1001, ['a', 'b'], 'b');
    assert.equal(shares.get('a'), 500);
    assert.equal(shares.get('b'), 501, 'el sobrante de redondeo va al consolidador');
    const three = rules.apportionEqually(1000, ['a', 'b', 'c']);
    assert.deepEqual([...three.values()], [334, 333, 333], 'sin consolidador, el sobrante va al primero');
    assert.equal(rules.apportionEqually(0, []).size, 0);
});

test('las tarifas se validan: zonas conocidas sin repetir y precios razonables', () => {
    assert.throws(() => rules.validRates([{ zone: 'MARTE', includedKg: 1, basePrice: 1, extraKgPrice: 0, days: '' }]), /desconocida/);
    assert.throws(() => rules.validRates([{ zone: 'LOCAL', includedKg: 1, basePrice: 1, extraKgPrice: 0, days: '' }, { zone: 'LOCAL', includedKg: 1, basePrice: 1, extraKgPrice: 0, days: '' }]), /repetida/);
    assert.throws(() => rules.validRates([{ zone: 'LOCAL', includedKg: 1, basePrice: 1.5, extraKgPrice: 0, days: '' }]), /precio/);
    assert.deepEqual(rules.validRates([{ zone: 'LOCAL', includedKg: '2', basePrice: 250, extraKgPrice: 75, days: ' 1 día ' }]), [{ zone: 'LOCAL', includedKg: 2, basePrice: 250, extraKgPrice: 75, days: '1 día' }]);
});

test('la lista base de Ecuador tiene tarifas válidas y avisa que son referenciales', () => {
    assert.ok(BASE_CARRIERS.length >= 5);
    for (const carrier of BASE_CARRIERS) {
        assert.doesNotThrow(() => rules.validRates(carrier.rates), carrier.name);
        assert.match(carrier.notes, /referencial|Ajusta/i, carrier.name);
        assert.ok(!carrier.website || carrier.website.startsWith('https://'), carrier.name);
    }
    assert.ok(BASE_CARRIERS.some(carrier => carrier.rates.some(rate => rate.zone === 'GALAPAGOS')), 'algún transportista llega a Galápagos');
});

test('el pedido de cada taller lleva su parte del envío; los pedidos anteriores conservan el envío en el primero', () => {
    const strategy = fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/marketplace-strategies.ts'), 'utf8');
    assert.match(strategy, /shippingLines: order\.shippingLines \}\)\)/, 'cada pedido de taller recibe una copia de la línea');
    assert.match(strategy, /const breakdown = await this\.shipping\.sellerShares\(ctx, aggregate\);/);
    assert.match(strategy, /index === 0 \? \{ shipping: aggregate\.shipping, shippingWithTax: aggregate\.shippingWithTax \}/);
    const hold = fs.readFileSync(path.join(__dirname, '../src/plugins/marketplace/checkout-hold.interceptor.ts'), 'utf8');
    assert.match(hold, /'setMarketplaceShipping'/, 'no se cambia el envío de un carrito reservado');
});

test('coordinación del envío comunitario: solo participantes, y solo el que consolida despacha', async () => {
    const { CommunityShipmentService } = require('../src/plugins/shipping/services/community-shipment.service');
    const { ForbiddenError } = require('@vendure/core');
    const shipment = { id: 1, orderCode: 'ABC', consolidatorChannelId: 4, carrierName: 'Servientrega', status: 'PENDING', trackingCode: '',
        participants: [{ channelId: '4', workshop: 'Wonderland', weightKg: 2, share: 460, handedOver: false }, { channelId: '3', workshop: 'GUSMAR', weightKg: 1, share: 230, handedOver: false }] };
    const notices = [], messages = [], locks = [];
    const repos = {
        CommunityShipment: { findOne: async () => shipment, save: async value => value, createQueryBuilder: () => {
            const query = { where: () => query, setLock: mode => (locks.push(mode), query), getOne: async () => shipment };
            return query;
        // ECOMM-193: el detalle que devuelve sendMessage lee los pedidos de los participantes.
        }, query: async () => [] },
        CommunityShipmentMessage: { save: async value => (messages.push(value), value), find: async () => messages },
        ShippingNotification: { save: async values => (notices.push(...values), values) },
    };
    const service = new CommunityShipmentService({ getRepository: (_ctx, entity) => repos[entity.name] });
    const as = channelId => ({ channelId });
    await assert.rejects(service.sendMessage(as('9'), 1, 'hola'), ForbiddenError, 'un taller ajeno no ve el envío');
    await service.sendMessage(as('3'), 1, ' Llevo los pares mañana ');
    assert.equal(messages[0].body, 'Llevo los pares mañana');
    assert.deepEqual(notices.map(item => item.channelId), [4], 'avisa a los demás, no a quien escribe');
    // ECOMM-190: la entrega al turno se registra desde «Pagos y despacho» con el canal del taller.
    await service.recordHandover(as('3'), 1, '3', true);
    assert.equal(shipment.participants[1].handedOver, true);
    assert.deepEqual(locks, ['pessimistic_write'], 'marcar la entrega bloquea la fila: dos talleres pueden escribir a la vez');
    assert.equal(notices.at(-1).channelId, 4, 'avisa al almacén de turno');
    await assert.rejects(service.recordHandover(as('3'), 1, '9', true), ForbiddenError, 'un taller ajeno no entrega');
    await assert.rejects(service.lockConsolidated(as('3'), 1), ForbiddenError, 'solo el que consolida despacha');
    const locked = await service.lockConsolidated(as('4'), 1);
    await service.recordDispatched(as('4'), locked, 'SRV-1', ['Wonderland', 'GUSMAR']);
    assert.equal(shipment.status, 'SHIPPED');
    assert.equal(shipment.trackingCode, 'SRV-1');
    assert.deepEqual(notices.at(-1).channelId, 3, 'avisa a los demás talleres');
    await assert.rejects(service.recordHandover(as('3'), 1, '3', false), /pendiente/);
});

test('ECOMM-118 (revisión de la MR): migración inmutable, parte referencial y sin mensajes en envíos cancelados', () => {
    const fs = require('node:fs');
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791778100000-warehouse-shipping.ts'), 'utf8');
    assert.doesNotMatch(migration, /from '\.\.\/plugins\//, 'la migración no importa código de los plugins');
    assert.equal((migration.match(/^    \["/gm) || []).length, 6, 'copia fija de los 6 transportistas base');
    const service = fs.readFileSync(path.join(__dirname, '../src/plugins/shipping/services/community-shipment.service.ts'), 'utf8');
    assert.match(service, /tu parte \(en partes iguales con los demás talleres\)/, 'ECOMM-160: reparto en partes iguales');
    assert.doesNotMatch(service, /cobrada en tu pedido/);
    const send = service.slice(service.indexOf('async sendMessage'), service.indexOf('async forSellerOrder'));
    assert.match(send, /if \(shipment\.status === 'CANCELLED'\) throw new UserInputError/);
});

test('ECOMM-118 (revisión de la MR): un pedido de taller recalculado conserva su parte del envío', async () => {
    const { marketplaceShippingEligibility, marketplaceShippingCalculator } = require('../src/plugins/shipping/marketplace-shipping-method');
    const child = { type: 'Seller', shippingLines: [{ listPrice: 425 }], shippingWithTax: 425, customFields: {} };
    assert.equal(await marketplaceShippingEligibility.check({}, child, [], {}), true);
    const result = await marketplaceShippingCalculator.calculate({}, child, [], {});
    assert.deepEqual([result.price, result.priceIncludesTax, result.taxRate], [425, true, 0]);
});
