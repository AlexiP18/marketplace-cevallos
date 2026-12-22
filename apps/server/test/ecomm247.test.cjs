const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { orderOutcome } = require('../src/plugins/marketplace/order-lifecycle');
const { RESERVATION_EXPIRED_REASON, AGGREGATE_CANCELLED_REASON } = require('../src/plugins/marketplace/order-cancellation');
const { orderProgress } = require('../src/plugins/warehouse/services/order-progress');
const { ReputationService } = require('../src/plugins/reputation/services/reputation.service');
const { AdminReputationResolver } = require('../src/plugins/reputation/api/reputation.resolver');
const model = require('../src/plugins/reputation/dashboard/strike-notice-model');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-247: quién canceló la parte de cada taller', () => {
    const outcome = (state, extra = {}) => orderOutcome({ state, proof: null, cancelReason: null, cancelledByStaff: false, ...extra });
    for (const state of ['PaymentSettled', 'Shipped', 'Delivered']) assert.equal(outcome(state), 'CONFIRMED', state);
    for (const state of ['ArrangingPayment', 'PaymentAuthorized']) assert.equal(outcome(state), 'PENDING', state);
    const expired = { cancelReason: RESERVATION_EXPIRED_REASON };
    assert.equal(outcome('Cancelled', expired), 'CUSTOMER', 'la reserva venció sin que el cliente enviara el pago');
    assert.equal(outcome('Cancelled', { ...expired, proof: 'PENDING' }), 'WORKSHOP', 'venció sin que el taller revisara el comprobante');
    assert.equal(outcome('Cancelled', { ...expired, proof: 'REJECTED' }), 'WORKSHOP');
    assert.equal(outcome('Cancelled', { cancelReason: 'El comprobante es falso', proof: 'REJECTED', cancelledByStaff: true }), 'WORKSHOP');
    assert.equal(outcome('Cancelled', { cancelReason: AGGREGATE_CANCELLED_REASON, cancelledByStaff: true }), 'WORKSHOP', 'la canceló el GAD Cevallos');
    assert.equal(outcome('Cancelled', { cancelReason: AGGREGATE_CANCELLED_REASON }), 'CUSTOMER');
});

test('ECOMM-247: el avance de cada taller lleva su logo', () => {
    const row = { code: 'A', state: 'PaymentSettled', workshop: 'Nike', pairs: 1, scanned: 0, proof: null };
    assert.deepEqual(orderProgress([{ ...row, logoId: 3, logoPreview: 'nike.png' }]).workshops[0].logo, { id: 3, preview: 'nike.png' });
    assert.equal(orderProgress([row]).workshops[0].logo, null);
});

function service(rows, profile = { id: 7 }) {
    const queries = [];
    const instance = Object.create(ReputationService.prototype);
    instance.connection = { getRepository: () => ({ query: async (sql, params) => { queries.push([sql, params]); return rows; } }) };
    instance.sellerProfiles = { findByChannel: async () => profile };
    return { instance, queries };
}
const ctx = (...granted) => ({ channelId: 4, userHasAllPermissions: wanted => wanted.every(item => granted.includes(item)) });
const strike = (id, daysAgo = 0) => ({ id, createdAt: new Date(Date.now() - daysAgo * 86_400_000), target: 'SELLER', category: 'X', reason: 'r', status: 'ACTIVE', sellerProfileId: 7 });

test('ECOMM-247: el personal del taller ve los strikes nuevos de su propio taller', async () => {
    const { instance, queries } = service([strike(9), strike(5, 30)]);
    const staff = ctx('ReadOrder');
    const first = await instance.workshopStrikeNotices(staff, null);
    assert.deepEqual([first.latestId, first.active, first.max, first.strikes.map(item => item.id)], ['9', 2, 3, [9]], 'sin afterId, los de los últimos 7 días');
    assert.match(queries[0][0], /s\.target = 'SELLER' AND s\.status = 'ACTIVE' AND s\."sellerProfileId" = \$1/);
    assert.deepEqual(queries[0][1], [7], 'el taller sale del canal, no de la petición');
    assert.deepEqual((await instance.workshopStrikeNotices(staff, '9')).strikes, []);
    assert.deepEqual((await instance.workshopStrikeNotices(staff, '4')).strikes.map(item => item.id), [9, 5]);
    assert.equal((await service([]).instance.workshopStrikeNotices(staff, '9')).latestId, '9', 'un strike anulado no retrocede lo ya visto');
    await assert.rejects(instance.workshopStrikeNotices(ctx(), null));
    await assert.rejects(instance.workshopStrikeNotices(ctx('ReadOrder', 'SuperAdmin'), null));
    await assert.rejects(service([], null).instance.workshopStrikeNotices(staff, null), undefined, 'canal sin taller');
    assert.deepEqual(Reflect.getMetadata('__permissions__', AdminReputationResolver.prototype.workshopStrikeNotices), ['ReadOrder']);
});

test('ECOMM-247: el aviso es para el personal de un taller y dice cuántos strikes le quedan', () => {
    assert.equal(model.workshopStrikeAudience(['ReadOrder'], 'nike'), true);
    assert.equal(model.workshopStrikeAudience(['ReadOrder', 'SuperAdmin'], 'nike'), false);
    assert.equal(model.workshopStrikeAudience(['ReadOrder'], '__default_channel__'), false);
    assert.equal(model.workshopStrikeAudience(undefined, 'nike'), false, 'permisos sin cargar');
    assert.equal(model.workshopStrikeTitle(1), 'Tu taller recibió un strike');
    assert.match(model.workshopStrikeStanding(1, 3), /1 de 3 strikes vigentes\. Con 2 más/);
    assert.match(model.workshopStrikeStanding(2, 3), /Con 1 más/);
    assert.match(model.workshopStrikeStanding(3, 3), /bloqueado/);
    assert.match(read('src/plugins/reputation/dashboard/index.tsx'), /id: 'reputation-workshop-strike-notice', location: 'layout'/);
});
