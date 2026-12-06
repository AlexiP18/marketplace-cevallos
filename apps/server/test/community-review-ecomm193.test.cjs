const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { communityDispatchPlan } = require('../src/plugins/warehouse/services/community-dispatch-rules');
const { CommunityDispatchService } = require('../src/plugins/warehouse/services/community-dispatch.service');
const { CommunityShipmentService, participantOrderState } = require('../src/plugins/shipping/services/community-shipment.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const row = (workshop, values = {}) => ({ orderId: workshop === 'Wonderland' ? '10' : '11', code: `C-${workshop}`, channelId: workshop === 'Wonderland' ? '4' : '3', workshop,
    state: 'PaymentSettled', pairs: 2, scanned: 2, invoice: true, handedOver: true, ...values });

test('ECOMM-193: los pares del almacén de turno se marcan listos; no se le «entregan»', () => {
    const own = row('Wonderland', { consolidates: true, handedOver: false });
    assert.equal(communityDispatchPlan([own, row('GUSMAR')]).blocker, 'Marca tus pares como listos para el envío en la pestaña Despacho.');
    assert.equal(communityDispatchPlan([own, row('GUSMAR', { handedOver: false })]).blocker,
        'Falta la entrega de GUSMAR. Marca tus pares como listos para el envío en la pestaña Despacho.', 'cada bloqueo con su texto');
    assert.equal(communityDispatchPlan([row('Wonderland', { consolidates: true }), row('GUSMAR')]).blocker, null);
    assert.equal(communityDispatchPlan([row('Wonderland'), row('GUSMAR', { handedOver: false })]).blocker, 'Falta la entrega de GUSMAR.', 'sin cambios para los demás talleres');
});

test('ECOMM-193: la lista del almacén de turno marca su propio pedido', async () => {
    const shipment = { id: 1, aggregateOrderId: 50, consolidatorChannelId: 4, participants: [
        { channelId: '4', workshop: 'Wonderland', weightKg: 2, share: 460, handedOver: false },
        { channelId: '3', workshop: 'GUSMAR', weightKg: 1, share: 230, handedOver: true },
    ] };
    const service = new CommunityDispatchService({ getRepository: () => ({ query: async () => [
        { orderId: '10', code: 'C-W', channelId: '4', workshop: 'Wonderland', state: 'PaymentSettled', pairs: 2, scanned: 2, invoice: true },
        { orderId: '11', code: 'C-G', channelId: '3', workshop: 'GUSMAR', state: 'PaymentSettled', pairs: 1, scanned: 1, invoice: true },
    ] }) }, {}, {});
    const rows = await service.orders({}, shipment);
    assert.deepEqual(rows.map(item => [item.workshop, item.consolidates, item.handedOver]), [['Wonderland', true, false], ['GUSMAR', false, true]]);
});

test('ECOMM-193: estado del pedido de cada taller en el detalle del envío', () => {
    assert.equal(participantOrderState(undefined), null, 'el almacén de turno sin pares no tiene pedido');
    assert.equal(participantOrderState('ArrangingPayment'), 'AWAITING_PAYMENT');
    assert.equal(participantOrderState('PaymentAuthorized'), 'AWAITING_PAYMENT');
    assert.equal(participantOrderState('PaymentSettled'), 'PAID');
    assert.equal(participantOrderState('Shipped'), 'SHIPPED');
    assert.equal(participantOrderState('Delivered'), 'SHIPPED');
    assert.equal(participantOrderState('Cancelled'), 'CANCELLED');
});

test('ECOMM-193: el detalle trae el estado de cada pedido y el pedido propio', async () => {
    const shipment = { id: 1, aggregateOrderId: 50, consolidatorChannelId: 5, status: 'PENDING', participants: [
        { channelId: '5', workshop: 'Rossy', weightKg: 0, share: 0, handedOver: true },
        { channelId: '4', workshop: 'Wonderland', weightKg: 2, share: 460, handedOver: false },
        { channelId: '3', workshop: 'GUSMAR', weightKg: 1, share: 230, handedOver: false },
    ] };
    const queries = [];
    const repos = {
        CommunityShipment: {
            createQueryBuilder: () => { const query = { where: () => query, setLock: () => query, getOne: async () => shipment }; return query; },
            query: async (sql, params) => (queries.push(params), [{ id: 21, state: 'PaymentSettled', channelId: '4' }, { id: 22, state: 'Cancelled', channelId: '3' }]),
        },
        CommunityShipmentMessage: { find: async () => [] },
    };
    const service = new CommunityShipmentService({ getRepository: (_ctx, entity) => repos[entity.name] });
    const detail = await service.shipment({ channelId: 4 }, 1);
    assert.deepEqual(detail.participants.map(item => [item.workshop, item.orderState]), [['Rossy', null], ['Wonderland', 'PAID'], ['GUSMAR', 'CANCELLED']]);
    assert.equal(detail.ownOrderId, '21');
    assert.equal(detail.isConsolidator, false);
    assert.deepEqual(queries[0], [50, ['5', '4', '3']], 'solo los pedidos de los talleres participantes de ese pedido del comprador');
    await assert.rejects(service.shipment({ channelId: 9 }, 1), /Forbidden|autorizado/i, 'un taller ajeno no ve el detalle');
});

test('ECOMM-193: el aviso inicial dice qué hacer en Pagos y despacho', async () => {
    const notices = [];
    const repos = {
        CommunityShipment: { findOne: async () => null, save: async value => ({ ...value, id: 7 }) },
        ShippingNotification: { save: async values => (notices.push(...values), values) },
    };
    const service = new CommunityShipmentService({ getRepository: (_ctx, entity) => repos[entity.name] });
    const input = { aggregateOrderId: 50, orderCode: 'F59EW3K7', consolidatorChannelId: '4', carrier: { name: 'Servientrega', phone: '', trackingUrl: '' }, destination: 'Quito',
        totalWeightKg: 3.0000000000000004, cost: 690, participants: [
            { channelId: '4', workshop: 'Wonderland', weightKg: 2, share: 345, handedOver: false },
            { channelId: '3', workshop: 'GUSMAR', weightKg: 1.1, share: 345, handedOver: false },
        ] };
    await service.create({}, input);
    const [own, other] = notices;
    assert.match(own.body, /Pagos y despacho → Envío comunitario adjunta la guía de remisión, la guía de envío y tu factura del envío\./);
    assert.match(own.body, /Marca tus propios pares como listos en la pestaña Despacho\./, 'el turno con pares');
    assert.match(other.body, /Entrega tus 1\.1 kg de pares y tu parte del envío a Wonderland/);
    assert.match(other.body, /alista tus pares, adjunta tu factura electrónica y registra la entrega en Pagos y despacho\./);
    assert.match(other.body, /Costo total \$6\.90 \(3 kg\)/, 'sin decimales de más');
    notices.length = 0;
    await service.create({}, { ...input, consolidatorChannelId: '5', participants: [{ channelId: '5', workshop: 'Rossy', weightKg: 0, share: 0, handedOver: true }, ...input.participants] });
    assert.doesNotMatch(notices[0].body, /Marca tus propios pares/, 'el turno sin pares no tiene pares que marcar');
});

test('ECOMM-193: textos del envío comunitario sin «todos los talleres» ni entregas a sí mismo', () => {
    const dispatch = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(dispatch, /own \? 'Marcar listo para el envío' : 'Registrar entrega al almacén de turno'/);
    assert.match(dispatch, /title=\{own \? 'Listo para el envío comunitario' : 'Entregado al almacén de turno'\}/);
    assert.doesNotMatch(dispatch, /te toca consolidarlo/);
    assert.match(dispatch, /item\.community\.isConsolidator \? 'Listo para el envío' : 'Entregado al turno'/);
    assert.match(dispatch, /onOpenCommunity=\{\(\) => setView\('community'\)\}/);
    const board = read('src/plugins/warehouse/dashboard/community-dispatch.tsx');
    assert.match(board, /HANDED_OVER: 'Listo para el envío'/);
    assert.doesNotMatch(board, /también se registran como entregados/);
    const notices = read('src/plugins/shipping/dashboard/notifications-page.tsx');
    assert.doesNotMatch(notices, /Cuando todos los talleres/);
    assert.match(notices, /si son dos o más/);
    assert.match(notices, /' · consolida \(sin pares\)'/);
    assert.match(notices, /if \(item\.orderState === 'CANCELLED'\) return 'No aplica';/);
    assert.match(notices, /\{ vista: 'despacho', pedido: shipment\.ownOrderId \}/, 'el taller llega a su pedido');
    const shipping = read('src/plugins/shipping/dashboard/shipping-page.tsx');
    assert.doesNotMatch(shipping, /Si todos los talleres del carrito/);
    assert.match(shipping, /Si dos o más talleres del carrito tienen el envío comunitario activado/);
    const schema = read('src/plugins/shipping/api/shipping.graphql.ts');
    assert.match(schema, /orderState: String/);
    assert.match(schema, /ownOrderId: ID/);
});
