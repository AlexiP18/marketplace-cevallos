const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const rules = require('../src/plugins/reputation/reputation-rules');
const { ReputationService } = require('../src/plugins/reputation/services/reputation.service');
const { CustomerReputationAuthenticationStrategy, reputationOrderProcess } = require('../src/plugins/reputation/customer-reputation-authentication');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { sellerLoginBlock } = require('../src/plugins/multivendor/seller-status-authentication');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const superadmin = { channelId: 1, activeUserId: 1, userHasAllPermissions: () => true };
const workshop = { channelId: 4, activeUserId: 9, userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };

test('ECOMM-152: máximo de 3 strikes, motivos de la lista y texto obligatorio', () => {
    assert.equal(rules.MAX_STRIKES, 3);
    assert.deepEqual(rules.reputationLevel(0), { active: 0, max: 3, remaining: 3, blocked: false });
    assert.deepEqual(rules.reputationLevel(2), { active: 2, max: 3, remaining: 1, blocked: false });
    assert.deepEqual(rules.reputationLevel(3), { active: 3, max: 3, remaining: 0, blocked: true });
    assert.ok(rules.isStrikeCategory('CUSTOMER', 'NO_PAGO'));
    assert.ok(!rules.isStrikeCategory('CUSTOMER', 'PEDIDO_NO_ENTREGADO'), 'cada destinatario tiene su lista');
    assert.ok(!rules.isStrikeCategory('SELLER', '__proto__'));
    assert.equal(rules.strikeCategoryLabel('SELLER', 'COBRO_INDEBIDO'), 'Cobro indebido o precio distinto al publicado');
    assert.deepEqual(rules.validateStrikeText('  No pagó   la reserva\r\n\r\n\r\n del lunes '), { value: 'No pagó la reserva\n\n del lunes' });
    assert.match(rules.validateStrikeText('corto').error, /al menos 10/);
    assert.match(rules.validateStrikeText('x'.repeat(1001)).error, /hasta 1000/);
    const reason = rules.sellerBlockReason([{ category: 'PEDIDO_NO_ENTREGADO', reason: 'Pedido A sin despachar.' }, { category: 'OTRO', reason: 'Reclamo B.' }]);
    assert.match(reason, /acumuló 3 strikes/);
    assert.match(reason, /1\. Pedido no entregado o entregado fuera de plazo: Pedido A sin despachar\./);
    assert.match(reason, /GAD Cevallos/);
});

test('ECOMM-152: un taller bloqueado no entra al panel y se le indica acercarse al GAD Cevallos', () => {
    assert.match(sellerLoginBlock(['BLOCKED']), /3 strikes.*GAD Cevallos/s);
    assert.equal(sellerLoginBlock(['BLOCKED', 'ACTIVE']), null, 'entra si otro de sus talleres está activo');
});

test('ECOMM-152: aprobar un taller bloqueado no lo reactiva; lo hace «Restituir acceso»', async () => {
    const saved = [];
    const events = [];
    const revoked = [];
    const service = Object.create(SellerProfileService.prototype);
    let profile = { id: 5, status: 'BLOCKED', rejectionReason: 'Tres strikes' };
    Object.assign(service, {
        findOne: async () => profile,
        connection: { getRepository: () => ({ save: async value => { saved.push({ ...value }); return value; } }) },
        events: { publish: async event => events.push(event.profile.status) },
        revokeSellerSessions: async (_ctx, value) => revoked.push(value.id),
    });
    await assert.rejects(service.approve({}, 5), /bloqueado por 3 strikes.*Reputación/s);
    await service.restoreFromBlock({}, 5);
    assert.deepEqual([profile.status, profile.rejectionReason, events], ['ACTIVE', null, ['ACTIVE']]);
    await assert.rejects(service.restoreFromBlock({}, 5), /no está bloqueado/);
    profile = { id: 6, status: 'ACTIVE' };
    await service.blockForStrikes({}, 6, 'Motivo');
    assert.deepEqual([profile.status, profile.rejectionReason, revoked, events.at(-1)], ['BLOCKED', 'Motivo', [6], 'BLOCKED']);
});

/** Servicio con una base de datos en memoria: cada consulta SQL se resuelve con su patrón. */
function harness({ strikes = [], orders = [], profiles = [{ id: 4, status: 'ACTIVE', channelId: 4 }] } = {}) {
    const state = { strikes: strikes.map((strike, index) => ({ id: index + 1, createdAt: new Date(2026, 10, index + 1), ...strike })), locks: [], revoked: [], blocked: [], restored: [] };
    const active = (target, column, key) => state.strikes.filter(strike => strike.target === target && strike[column] === key && strike.status === 'ACTIVE').length;
    const repo = {
        query: async (sql, params = []) => {
            if (/FOR UPDATE/.test(sql)) {
                state.locks.push(sql.match(/FROM (\w+)/)[1]);
                if (/seller_profile/.test(sql)) {
                    const profile = profiles.find(item => item.id === params[0]);
                    return profile ? [{ ...profile, channel_id: profile.channelId }] : [];
                }
                return [{ id: params[0] }];
            }
            if (/count\(\*\)::int AS count/.test(sql)) return [{ count: active(params[0], /sellerProfileId/.test(sql) ? 'sellerProfileId' : 'customerId', params[1]) }];
            if (/FROM "order" o/.test(sql)) {
                const order = orders.find(item => item.code === params[0]);
                return order && (params[2] === undefined || !params[2].includes(order.state)) ? [order] : [];
            }
            // ECOMM-173: nadie está suspendido en estas pruebas; «Restituir acceso» levanta la suspensión.
            if (/^\s*SELECT 1 FROM marketplace_reputation_case/.test(sql)) return [];
            if (/^\s*UPDATE marketplace_reputation_case/.test(sql)) return [];
            // ECOMM-176: un strike vigente por taller y cliente.
            if (/"sellerProfileId" = \$1 AND "customerId" = \$2 AND status = 'ACTIVE'/.test(sql)) return state.strikes.some(strike => strike.target === 'CUSTOMER' && strike.sellerProfileId === params[0] && strike.customerId === params[1] && strike.status === 'ACTIVE') ? [{}] : [];
            if (/SELECT 1 FROM marketplace_reputation_strike/.test(sql)) return state.strikes.some(strike => strike.orderId === params[0] && strike.status === 'ACTIVE') ? [{}] : [];
            if (/^\s*UPDATE marketplace_reputation_strike/.test(sql)) {
                for (const strike of state.strikes) if (params[3].includes(strike.id) && strike.status === 'ACTIVE') Object.assign(strike, { status: params[0], closedReason: params[1] });
                return [];
            }
            if (/FROM customer c/.test(sql) && /LEFT JOIN marketplace_reputation_strike/.test(sql)) {
                const id = params[0];
                return [{ id, firstName: 'Ana', lastName: 'Pérez', emailAddress: 'ana@test', active: active('CUSTOMER', 'customerId', id), total: state.strikes.filter(strike => strike.customerId === id).length, lastStrikeAt: null, workshops: 1 }];
            }
            if (/FROM seller_profile sp/.test(sql) && /WHERE sp.id = \$1/.test(sql)) {
                const profile = profiles.find(item => item.id === params[0]);
                return [{ id: profile.id, businessName: 'Taller', slug: 'taller', status: profile.status, active: active('SELLER', 'sellerProfileId', profile.id), total: 0, lastStrikeAt: null }];
            }
            if (/FROM marketplace_reputation_strike s/.test(sql)) {
                const strike = state.strikes.find(item => item.id === params[0]);
                return strike ? [{ ...strike, workshopName: 'Taller', workshopSlug: 'taller', customerName: 'Ana Pérez', customerEmail: 'ana@test' }] : [];
            }
            throw new Error(`Consulta no simulada: ${sql}`);
        },
        save: async entity => {
            if (entity.target === 'CUSTOMER' && state.strikes.some(strike => strike.orderId === entity.orderId && strike.status === 'ACTIVE')) {
                throw Object.assign(new Error('duplicate key'), { code: '23505' });
            }
            const row = { ...entity, id: state.strikes.length + 1, createdAt: new Date() };
            state.strikes.push(row);
            return row;
        },
        find: async ({ where }) => state.strikes.filter(strike => Object.entries(where).every(([key, value]) => strike[key] === value)),
        findOne: async ({ where }) => state.strikes.find(strike => strike.id === where.id) ?? null,
    };
    const service = Object.create(ReputationService.prototype);
    Object.assign(service, {
        repo: () => repo,
        sellerProfiles: {
            findByChannel: async (_ctx, channelId) => (channelId === 4 ? { id: 4 } : null),
            blockForStrikes: async (_ctx, id, reason) => { state.blocked.push({ id, reason }); profiles.find(item => item.id === id).status = 'BLOCKED'; },
            restoreFromBlock: async (_ctx, id) => { state.restored.push(id); profiles.find(item => item.id === id).status = 'ACTIVE'; },
        },
        revokeCustomerSessions: async (_ctx, customerId) => { state.revoked.push(customerId); },
    });
    return { service, state, profiles };
}

const customerStrike = (orderId, sellerProfileId = 4, status = 'ACTIVE') => ({ target: 'CUSTOMER', sellerProfileId, customerId: 30, orderId, orderCode: `P${orderId}`, category: 'NO_PAGO', reason: 'No pagó la reserva.', status });
const reason = 'Reservó el lunes y no pagó en el plazo.';

test('ECOMM-152: el taller registra un strike por pedido suyo; el tercero (de cualquier taller) bloquea al cliente', async () => {
    const orders = [{ id: 103, code: 'P103', state: 'Cancelled', customerId: 30 }, { id: 104, code: 'P104', state: 'AddingItems', customerId: 30 }];
    // ECOMM-176: los dos strikes previos son de otros talleres; el taller 4 puede registrar uno.
    const { service, state } = harness({ strikes: [customerStrike(101, 8), customerStrike(102, 9)], orders });
    await assert.rejects(service.issueCustomerStrike(superadmin, { orderCode: 'P103', category: 'NO_PAGO', reason }), /Forbidden|permiso/i, 'el GAD Cevallos no registra strikes a clientes');
    await assert.rejects(service.issueCustomerStrike(workshop, { orderCode: 'P103', category: 'PEDIDO_NO_ENTREGADO', reason }), /Elige el motivo/);
    await assert.rejects(service.issueCustomerStrike(workshop, { orderCode: 'P103', category: 'NO_PAGO', reason: 'corto' }), /al menos 10/);
    await assert.rejects(service.issueCustomerStrike(workshop, { orderCode: 'P104', category: 'NO_PAGO', reason }), /No encontramos un pedido P104/, 'un carrito no admite strike');
    const strike = await service.issueCustomerStrike(workshop, { orderCode: ' p103 ', category: 'NO_PAGO', reason });
    assert.deepEqual([strike.status, strike.orderCode, strike.categoryLabel], ['ACTIVE', 'P103', 'Reservó y no pagó el pedido']);
    assert.ok(state.locks.includes('customer'), 'bloquea la fila del cliente para no pasar de 3');
    assert.deepEqual(state.revoked, [30], 'el tercer strike cierra sus sesiones');
    await assert.rejects(service.issueCustomerStrike(workshop, { orderCode: 'P103', category: 'NO_PAGO', reason }), /ya tiene 3 strikes/);
});

test('ECOMM-176: un taller tiene como máximo un strike vigente por cliente', async () => {
    const orders = [{ id: 103, code: 'P103', state: 'Cancelled', customerId: 30 }];
    const { service, state } = harness({ strikes: [customerStrike(101)], orders });
    await assert.rejects(service.issueCustomerStrike(workshop, { orderCode: 'P103', category: 'NO_PAGO', reason }), /ya tiene un strike vigente con este cliente/);
    state.strikes[0].status = 'ANNULLED';
    const strike = await service.issueCustomerStrike(workshop, { orderCode: 'P103', category: 'NO_PAGO', reason });
    assert.equal(strike.status, 'ACTIVE', 'con el anterior anulado, registra otro');
});

test('ECOMM-152: un pedido admite un solo strike al cliente', async () => {
    const { service } = harness({ strikes: [customerStrike(103)], orders: [{ id: 103, code: 'P103', state: 'Cancelled', customerId: 30 }] });
    await assert.rejects(service.issueCustomerStrike(workshop, { orderCode: 'P103', category: 'NO_PAGO', reason }), /ya tiene un strike/);
});

test('ECOMM-152: el taller retira su strike si el cliente no está bloqueado; bloqueado, decide el GAD Cevallos', async () => {
    const { service, state } = harness({ strikes: [customerStrike(101), customerStrike(102, 8)] });
    await assert.rejects(service.annulStrike(workshop, 2, 'Lo registré por error, era otro cliente.'), /Forbidden|permiso/i, 'no retira el de otro taller');
    const annulled = await service.annulStrike(workshop, 1, 'El pago sí llegó, era un retraso del banco.');
    assert.equal(annulled.status, 'ANNULLED');
    await assert.rejects(service.annulStrike(workshop, 1, 'Otra vez el mismo strike anulado.'), /ya no está vigente/);
    // Con el strike de otro taller (2), dos más llegan a 3.
    state.strikes.push({ ...customerStrike(105), id: 3 }, { ...customerStrike(106), id: 4 });
    await assert.rejects(service.annulStrike(workshop, 3, 'El pago sí llegó, era un retraso.'), /solo el GAD Cevallos/);
    await assert.rejects(service.annulStrike(superadmin, 3, 'El taller confirmó el pago tarde.'), /Restituir acceso/);
    await assert.rejects(service.restoreCustomer(workshop, 30, 'El cliente pagó el pedido.'), /Forbidden|permiso/i);
    const restored = await service.restoreCustomer(superadmin, 30, 'El cliente se acercó y pagó el pedido.');
    assert.deepEqual([restored.active, restored.blocked], [0, false]);
    assert.deepEqual(state.strikes.filter(strike => strike.status === 'RESOLVED').map(strike => strike.closedReason), Array(3).fill('El cliente se acercó y pagó el pedido.'));
    await assert.rejects(service.restoreCustomer(superadmin, 30, 'Otra vez sin estar bloqueado.'), /no está bloqueado por strikes ni suspendido/);
});

test('ECOMM-152: el GAD Cevallos registra strikes a un taller; con el tercero lo bloquea y solo él lo restituye', async () => {
    const profiles = [{ id: 4, status: 'ACTIVE', channelId: 4 }, { id: 7, status: 'PENDING_APPROVAL', channelId: 7 }];
    const sellerStrike = { target: 'SELLER', sellerProfileId: 4, customerId: null, category: 'OTRO', reason: 'Reclamo confirmado.', status: 'ACTIVE' };
    const { service, state } = harness({ strikes: [sellerStrike, sellerStrike], profiles, orders: [{ id: 200, code: 'P200', customerId: 30 }] });
    await assert.rejects(service.issueSellerStrike(workshop, { sellerProfileId: 4, category: 'OTRO', reason }), /Forbidden|permiso/i);
    await assert.rejects(service.issueSellerStrike(superadmin, { sellerProfileId: 7, category: 'OTRO', reason }), /talleres aprobados/);
    await assert.rejects(service.issueSellerStrike(superadmin, { sellerProfileId: 4, category: 'NO_PAGO', reason }), /Elige el motivo/);
    await assert.rejects(service.issueSellerStrike(superadmin, { sellerProfileId: 4, category: 'PEDIDO_NO_ENTREGADO', reason, orderCode: 'X1' }), /no es de este taller/);
    const strike = await service.issueSellerStrike(superadmin, { sellerProfileId: 4, category: 'PEDIDO_NO_ENTREGADO', reason, orderCode: 'p200' });
    assert.deepEqual([strike.status, strike.orderCode], ['ACTIVE', 'P200']);
    assert.equal(state.blocked.length, 1, 'el tercero bloquea al taller');
    assert.match(state.blocked[0].reason, /^Tu taller acumuló 3 strikes/);
    assert.match(state.blocked[0].reason, /3\. Pedido no entregado o entregado fuera de plazo: Reservó el lunes/);
    await assert.rejects(service.issueSellerStrike(superadmin, { sellerProfileId: 4, category: 'OTRO', reason }), /ya está bloqueado/);
    await assert.rejects(service.annulStrike(superadmin, 1, 'El reclamo era de otro taller.'), /Restituir acceso/);
    await assert.rejects(service.restoreSeller(superadmin, 4, 'corto'), /al menos 10/);
    const restored = await service.restoreSeller(superadmin, 4, 'El taller se acercó y reembolsó al comprador.');
    assert.deepEqual([restored.status, restored.active, restored.blocked, state.restored], ['ACTIVE', 0, false, [4]]);
});

test('ECOMM-152: la tienda no deja entrar ni pagar a un cliente con 3 strikes', async () => {
    let count = 3;
    // ECOMM-173: la consulta devuelve los strikes vigentes y si el GAD Cevallos suspendió la cuenta.
    const connection = { getRepository: () => ({ query: async sql => (/FROM administrator/.test(sql) ? [] : [{ strikes: count, suspended: false }]) }) };
    const strategy = new CustomerReputationAuthenticationStrategy();
    strategy.connection = connection;
    strategy.native = { authenticate: async (_ctx, data) => (data.password === 'ok' ? { id: 12 } : false) };
    assert.equal(await strategy.authenticate({}, { username: 'ana@test', password: 'mal' }), false, 'con la contraseña incorrecta, el error genérico');
    assert.equal(await strategy.authenticate({}, { username: 'ana@test', password: 'ok' }), rules.CUSTOMER_BLOCKED_CODE);
    count = 2;
    assert.deepEqual(await strategy.authenticate({}, { username: 'ana@test', password: 'ok' }), { id: 12 });
    assert.equal(strategy.name, 'native');

    reputationOrderProcess.init({ get: () => connection });
    assert.equal(await reputationOrderProcess.onTransitionStart('AddingItems', 'ArrangingPayment', { ctx: {}, order: { customerId: 30 } }), undefined);
    count = 3;
    assert.match(await reputationOrderProcess.onTransitionStart('AddingItems', 'ArrangingPayment', { ctx: {}, order: { customerId: 30 } }), /GAD Cevallos/);
    assert.equal(await reputationOrderProcess.onTransitionStart('ArrangingPayment', 'Cancelled', { ctx: {}, order: { customerId: 30 } }), undefined, 'puede cancelar');
});

test('ECOMM-152: cableado del plugin, migración, dashboard y tienda', () => {
    const plugin = read('src/plugins/reputation/reputation.plugin.ts');
    assert.match(plugin, /imports: \[PluginCommonModule, MultivendorPlugin, WarehousePlugin\]/, 'ECOMM-173: la evidencia del comprobante sale de bodega');
    assert.match(plugin, /shopAuthenticationStrategy = \[\s*new CustomerReputationAuthenticationStrategy\(\)/);
    assert.match(plugin, /reputationOrderProcess/);
    const config = read('src/vendure-config.ts');
    assert.ok(config.indexOf('MultivendorPlugin.init') < config.indexOf('        ReputationPlugin,'), 'después de multivendedor');
    const migration = read('src/migrations/1791779700000-reputation-strikes.ts');
    assert.match(migration, /UNIQUE INDEX "UQ_marketplace_reputation_strike_order" ON "marketplace_reputation_strike" \("orderId"\) WHERE "target" = 'CUSTOMER' AND "status" = 'ACTIVE'/);
    assert.match(migration, /CHECK \(\("target" = 'CUSTOMER'\) = \("customerId" IS NOT NULL\)\)/);
    assert.match(read('src/plugins/multivendor/api/common.graphql.ts'), /SUSPENDED\n\s+BLOCKED/);
    assert.match(read('src/plugins/multivendor/dashboard/superadmin-scope.ts'), /'\/reputation'/);
    const page = read('src/plugins/reputation/dashboard/reputation-page.tsx');
    assert.match(page, /TabsTrigger value="sellers">Talleres/);
    assert.match(page, /TabsTrigger value="customers">Clientes/);
    assert.match(page, /Restituir acceso/);
    const storefront = path.join(__dirname, '../../storefront/src');
    assert.match(fs.readFileSync(path.join(storefront, 'features/authentication/routes/sign-in/actions.ts'), 'utf8'), /authenticationError === CUSTOMER_BLOCKED_CODE/);
    assert.match(fs.readFileSync(path.join(storefront, 'features/account/routes/layout.tsx'), 'utf8'), /'\/account\/reputation'/);
});
