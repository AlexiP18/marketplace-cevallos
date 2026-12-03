const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { AssetType } = require('@vendure/core');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');

function setup({ sameChannel = true, superAdmin = false, assetType = AssetType.IMAGE, actorId = '4', activeSales = 0 } = {}) {
    const profile = { id: '1', seller: { id: '2' }, channel: { id: '3' }, administrator: { id: '4' }, businessName: 'Taller', primaryBankAccount: { bankName: 'Banco', accountNumber: '1234', accountType: 'AHORROS' } };
    const saved = [];
    const administratorUpdates = [];
    const sellerUpdates = [];
    const personalUpdates = [];
    const queries = [];
    const connection = { getRepository: () => ({ findOne: async () => profile, save: async value => { saved.push(value); return value; }, query: async (sql, params) => { queries.push({ sql, params }); return [{ count: activeSales }]; } }) };
    const registration = Object.create(SellerRegistrationService.prototype);
    registration.isEmailAvailable = async () => true;
    // ECOMM-183: los celulares nuevos se comparan con los de los demás talleres (aquí no hay otros).
    registration.connection = { getRepository: () => ({ find: async () => [] }) };
    const service = new SellerProfileService(connection, {}, registration,
        { update: async (_ctx, input) => administratorUpdates.push(input), findOneByUserId: async (_ctx, userId) => userId === 'u1' ? { id: actorId } : undefined },
        { update: async (_ctx, input) => sellerUpdates.push(input) },
        { findOne: async () => ({ id: '9', type: assetType, preview: '/logo' }) },
        { save: async (_ctx, _administrator, input) => personalUpdates.push(input) });
    const ctx = { channelId: sameChannel ? '3' : '5', activeUserId: 'u1', userHasAllPermissions: () => superAdmin };
    return { service, profile, ctx, saved, administratorUpdates, sellerUpdates, personalUpdates, queries };
}

test('actualiza perfil, cuenta de acceso y logo en el canal autorizado', async () => {
    const state = setup();
    await state.service.update(state.ctx, { id: '1', business: { name: 'Taller Nuevo', logoAssetId: '9' }, administrator: { firstName: 'Ana', lastName: 'Vera', emailAddress: 'ANA@example.com', contactPhone: '0991234567' } });
    assert.equal(state.saved[0].logo.id, '9');
    assert.equal(state.saved[0].adminEmail, 'ana@example.com');
    assert.equal(state.saved[0].adminPhone, '099 123 4567');
    assert.equal(state.administratorUpdates[0].emailAddress, 'ana@example.com');
    assert.equal(state.sellerUpdates[0].name, 'Taller Nuevo');
});

test('otro administrador del almacén no cambia la cuenta de acceso del dueño, pero sí los datos del negocio', async () => {
    const staff = setup({ actorId: '7' });
    await assert.rejects(staff.service.update(staff.ctx, { id: '1', administrator: { emailAddress: 'intruso@example.com' } }), /not currently authorized|ForbiddenError|forbidden/i);
    assert.equal(staff.administratorUpdates.length, 0);
    await staff.service.update(staff.ctx, { id: '1', business: { name: 'Taller Renovado' } });
    assert.equal(staff.sellerUpdates[0].name, 'Taller Renovado');
    const superadmin = setup({ superAdmin: true, actorId: '7' });
    await superadmin.service.update(superadmin.ctx, { id: '1', administrator: { firstName: 'Ana' } });
    assert.equal(superadmin.administratorUpdates[0].firstName, 'Ana');
});

test('reenviar el logo actual no lo vuelve a validar, aunque no esté en el canal del almacén', async () => {
    const state = setup({ assetType: AssetType.BINARY });
    state.profile.logo = { id: '9', preview: '/logo' };
    await state.service.update(state.ctx, { id: '1', business: { logoAssetId: '9', name: 'Taller' } });
    assert.equal(state.saved[0].logo.id, '9');
    await assert.rejects(state.service.update(state.ctx, { id: '1', business: { logoAssetId: '10' } }), /imagen válida/);
});

test('permite quitar el logo y rechaza archivos que no son imágenes', async () => {
    const state = setup();
    await state.service.update(state.ctx, { id: '1', business: { logoAssetId: null } });
    assert.equal(state.saved[0].logo, null);
    const invalid = setup({ assetType: AssetType.BINARY });
    await assert.rejects(invalid.service.update(invalid.ctx, { id: '1', business: { logoAssetId: '9' } }), /imagen válida/);
    assert.equal(invalid.saved.length, 0);
});

test('impide modificar otro canal y valida el RUC antes de guardar', async () => {
    const other = setup({ sameChannel: false });
    await assert.rejects(other.service.update(other.ctx, { id: '1', business: { name: 'Otro taller' } }));
    assert.equal(other.sellerUpdates.length, 0);
    const invalid = setup();
    await assert.rejects(invalid.service.update(invalid.ctx, { id: '1', tax: { ruc: '123' } }), /RUC/);
    assert.equal(invalid.saved.length, 0);
});

test('valida el logo antes de crear los recursos del vendedor', async () => {
    const service = Object.create(SellerRegistrationService.prototype);
    let created = false;
    service.validateRegistrationInput = async () => {};
    service.assetService = { findOne: async () => ({ type: AssetType.BINARY }) };
    service.sellerService = { create: async () => { created = true; } };
    await assert.rejects(service.registerSeller({ apiType: 'admin' }, { business: { name: 'Taller', slug: 'taller', logoAssetId: '9' } }), /imagen válida/);
    assert.equal(created, false);
});

test('rechaza un correo usado antes de actualizar la cuenta', async () => {
    const state = setup();
    state.service.registration.isEmailAvailable = async () => false;
    await assert.rejects(state.service.update(state.ctx, { id: '1', administrator: { emailAddress: 'ocupado@example.com' } }), /correo ya está registrado/);
    assert.equal(state.administratorUpdates.length, 0);
    assert.equal(state.saved.length, 0);
});

test('permite conservar el correo de la propia cuenta', async () => {
    const state = setup();
    state.profile.administrator.emailAddress = 'ana@example.com';
    state.service.registration.isEmailAvailable = async () => false;
    await state.service.update(state.ctx, { id: '1', administrator: { emailAddress: 'ANA@example.com' } });
    assert.equal(state.saved[0].adminEmail, 'ana@example.com');
});

test('guarda la foto personal sin cambiar el logo del negocio', async () => {
    const state = setup();
    state.profile.logo = { id: 'logo-negocio' };
    await state.service.update(state.ctx, { id: '1', administrator: { photoAssetId: '9' } });
    assert.equal(state.personalUpdates[0].photoAssetId, '9');
    assert.equal(state.saved[0].logo.id, 'logo-negocio');
});

test('rechaza la foto personal inválida antes de crear el vendedor', async () => {
    const service = Object.create(SellerRegistrationService.prototype);
    let created = false;
    service.validateRegistrationInput = async () => {};
    service.assetService = { findOne: async () => ({ type: AssetType.BINARY }) };
    service.sellerService = { create: async () => { created = true; } };
    await assert.rejects(service.registerSeller({ apiType: 'admin' }, { business: { name: 'Taller', slug: 'taller' }, administrator: { photoAssetId: '9' } }), /foto de perfil/);
    assert.equal(created, false);
});

test('no permite asociar activos del administrador desde el registro público', async () => {
    const service = Object.create(SellerRegistrationService.prototype);
    service.validateRegistrationInput = async () => {};
    service.consents = { verify: () => [] }; // ECOMM-134: aceptaciones válidas; aquí se prueba solo la foto.
    await assert.rejects(service.registerSeller({ apiType: 'shop' }, { administrator: { photoAssetId: '9' } }), /desde el administrador/);
});

test('ECOMM-162: con ventas en curso el superadministrador no edita ni suspende el taller; el propio taller sí edita', async () => {
    const { activeSalesBlock, ACTIVE_SALE_STATES } = require('../src/plugins/multivendor/active-sales');
    assert.deepEqual([...ACTIVE_SALE_STATES], ['ArrangingPayment', 'PaymentAuthorized', 'PaymentSettled', 'PartiallyFulfilled']);
    assert.equal(activeSalesBlock(0, 'edit'), null);
    assert.match(activeSalesBlock(2, 'suspend', 'Wonderland'), /^Wonderland tiene 2 ventas en curso .* Podrás suspenderlo cuando las termine\.$/);
    assert.match(activeSalesBlock(1, 'edit', 'Wonderland'), /1 venta en curso .* editar sus datos/);

    const superadmin = setup({ superAdmin: true, activeSales: 1 });
    await assert.rejects(superadmin.service.update(superadmin.ctx, { id: '1', business: { name: 'Taller Nuevo' } }), /1 venta en curso/);
    assert.equal(superadmin.saved.length, 0);
    assert.deepEqual(superadmin.queries[0].params, [3, [...ACTIVE_SALE_STATES]], 'cuenta los pedidos del canal del taller');
    await assert.rejects(superadmin.service.suspend(superadmin.ctx, '1', 'Incumplimiento de normas del marketplace'), /Podrás suspenderlo/);
    assert.equal(superadmin.saved.length, 0);

    const owner = setup({ activeSales: 3 });
    await owner.service.update(owner.ctx, { id: '1', business: { name: 'Taller Propio' } });
    assert.equal(owner.saved.length, 1, 'el taller edita «Mi almacén» aunque tenga ventas en curso');

    const free = setup({ superAdmin: true });
    await free.service.update(free.ctx, { id: '1', business: { name: 'Taller Libre' } });
    assert.equal(free.saved.length, 1);
});

test('ECOMM-162: el dashboard bloquea «Editar datos» y «Suspender» con ventas en curso y lo explica', () => {
    const fs = require('node:fs');
    const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor', file), 'utf8');
    const detail = read('dashboard/seller-profile-detail.tsx');
    assert.match(detail, /activeSales\n/, 'la consulta pide las ventas en curso');
    assert.match(detail, /disabled=\{statusMutation\.isPending \|\| Boolean\(suspendBlocked\)\}/);
    assert.match(detail, /editBlocked\n\s+\? <Button variant="outline" disabled/);
    assert.match(detail, /data-active-sales-notice/);
    assert.match(read('dashboard/seller-profile-edit.tsx'), /activeSales > 0 \? <div role="note"/, 'la edición por enlace directo también se bloquea');
    assert.match(read('api/admin.graphql.ts'), /activeSales: Int!/);
});
