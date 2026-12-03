const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { Role, Channel } = require('@vendure/core');
const { SellerRegistrationService } = require('../src/plugins/multivendor/services/seller-registration.service');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function setup(channels = []) {
    const profiles = [
        { id: 1, slug: 'calzado-uno', previousSlugs: ['uno-viejo'], channel: { id: 11 }, status: 'ACTIVE' },
        { id: 2, slug: 'taller-dos', previousSlugs: [], channel: { id: 12 }, status: 'ACTIVE', seller: { id: 22 }, administrator: { id: 32 }, businessName: 'Taller Dos', contactPhone: '', taxContactPhone: '', adminPhone: '', socialLinks: {} },
    ];
    const roleUpdates = [];
    const saved = [];
    const repo = entity => entity === Role ? { update: async (where, values) => roleUpdates.push([where, values]) }
        : entity === Channel ? { findOne: async ({ where }) => channels.find(channel => where.some(item => item.code === channel.code || item.token === channel.token)) ?? null }
        : { find: async () => profiles, findOne: async () => profiles[1], save: async value => { saved.push({ ...value }); return value; }, query: async () => [{ count: 0 }] };
    const connection = { getRepository: (_ctx, entity) => repo(entity) };
    const registration = Object.create(SellerRegistrationService.prototype);
    registration.connection = connection;
    const service = new SellerProfileService(connection, {}, registration, {}, { update: async () => undefined }, {}, {});
    return { profiles, roleUpdates, saved, registration, service, ctx: { channelId: '12', activeUserId: 'u1', userHasAllPermissions: () => true } };
}

test('ECOMM-184: el slug se valida y no puede ser actual ni anterior de otro taller, ni de otro canal', async () => {
    const { registration } = setup([{ id: 12, code: 'taller-dos', token: 'taller-dos' }, { id: 99, code: 'canal-ajeno', token: 'tok' }]);
    assert.equal(registration.normalizeSlug('  Mi-Taller-2 '), 'mi-taller-2');
    for (const bad of ['', 'con espacio', 'acentuado-é', '-guion', 'a--b']) assert.throws(() => registration.normalizeSlug(bad), /únicamente letras minúsculas/, bad);
    await assert.rejects(registration.assertSlugAvailable({}, 'calzado-uno', 2), /ya está en uso/);
    await assert.rejects(registration.assertSlugAvailable({}, 'uno-viejo', 2), /ya está en uso/, 'el enlace viejo de otro taller sigue siendo suyo');
    await assert.rejects(registration.assertSlugAvailable({}, 'canal-ajeno', 2), /canal "canal-ajeno" ya existe/);
    await registration.assertSlugAvailable({}, 'taller-dos', 2);
    await registration.assertSlugAvailable({}, 'nuevo-nombre', 2);
    await assert.rejects(registration.assertSlugAvailable({}, 'taller-dos'), /ya está en uso/, 'en el registro no hay taller propio');
});

test('ECOMM-184: al cambiar el slug se guarda el anterior y se renombra el rol del almacén', async () => {
    const { service, saved, roleUpdates, ctx } = setup();
    await service.update(ctx, { id: '2', business: { name: 'Taller Dos Nuevo', slug: 'taller-dos-nuevo' } });
    assert.equal(saved.at(-1).slug, 'taller-dos-nuevo');
    assert.deepEqual(saved.at(-1).previousSlugs, ['taller-dos']);
    assert.deepEqual(roleUpdates, [[{ code: 'seller-admin-taller-dos' }, { code: 'seller-admin-taller-dos-nuevo' }]]);
    await assert.rejects(service.update(ctx, { id: '2', business: { slug: 'uno-viejo' } }), /ya está en uso/);
    await service.update(ctx, { id: '2', business: { slug: 'taller-dos' } });
    assert.deepEqual(saved.at(-1).previousSlugs, ['taller-dos-nuevo'], 'volver a un slug propio lo quita de los anteriores');
});

test('ECOMM-184: el slug anterior encuentra al taller y la tienda redirige al actual', () => {
    const profileService = read('src/plugins/multivendor/services/seller-profile.service.ts');
    assert.match(profileService, /profile\."previousSlugs" @> CAST\(:slugs AS jsonb\)/);
    assert.match(read('src/migrations/1791780000000-seller-previous-slugs.ts'), /ADD "previousSlugs" jsonb NOT NULL DEFAULT '\[\]'/);
    const page = fs.readFileSync(path.join(__dirname, '../../storefront/src/features/seller/workshops/routes/detail-page.tsx'), 'utf8');
    assert.match(page, /if \(workshop\.slug !== slug\) permanentRedirect\(\{href: workshopPath\(workshop\.slug, searchParamsResolved\), locale\}\);/);
    const form = read('src/plugins/multivendor/dashboard/seller-profile-edit.tsx');
    assert.match(form, /\.\.\.\(slug !== profile\.slug \? \{ slug \} : \{\}\)/, 'solo se envía el slug si cambió');
    assert.match(read('src/plugins/multivendor/dashboard/my-warehouse.tsx'), /<Button type="submit" form=\{MY_WAREHOUSE_FORM\}/, 'Guardar cambios en la cabecera');
});
