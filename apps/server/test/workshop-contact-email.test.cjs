const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const { DEFAULT_WORKSHOP_STOREFRONT, mergeWorkshopStorefront } = require('../src/plugins/multivendor/workshop-theme');
const { WorkshopStorefrontService } = require('../src/plugins/multivendor/services/workshop-storefront.service');

test('ECOMM-121: el correo del taller se muestra por defecto y el taller puede ocultarlo', () => {
    assert.equal(DEFAULT_WORKSHOP_STOREFRONT.showEmail, true);
    const merged = mergeWorkshopStorefront(DEFAULT_WORKSHOP_STOREFRONT, { showEmail: false });
    assert.equal(merged.value.showEmail, false);
    assert.ok('error' in mergeWorkshopStorefront(DEFAULT_WORKSHOP_STOREFRONT, { showEmail: 'no' }));
});

test('ECOMM-121: contactEmail devuelve el correo del perfil salvo que el taller lo oculte o no sea válido', async () => {
    const service = (row) => {
        const instance = Object.create(WorkshopStorefrontService.prototype);
        instance.connection = { getRepository: () => ({ findOne: async () => row }) };
        instance.requestCache = { get: (_ctx, _key, load) => load() };
        return instance;
    };
    assert.equal(await service(null).publicEmail({}, { id: 1, adminEmail: ' taller@calzarte.test ' }), 'taller@calzarte.test');
    assert.equal(await service({ showEmail: true }).publicEmail({}, { id: 1, adminEmail: 'taller@calzarte.test' }), 'taller@calzarte.test');
    assert.equal(await service({ showEmail: false }).publicEmail({}, { id: 1, adminEmail: 'taller@calzarte.test' }), null);
    assert.equal(await service(null).publicEmail({}, { id: 1, adminEmail: 'sin-arroba' }), null);
    for (const crafted of ['a@b.com?cc=x@y.com', 'a@b.com&subject=hola', 'a@b.com,c@d.com', 'a@b.com;c@d.com', 'a%40b@c.com']) {
        assert.equal(await service(null).publicEmail({}, { id: 1, adminEmail: crafted }), null, crafted);
    }
});

test('ECOMM-121: la columna showEmail se agrega con valor verdadero por defecto', () => {
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791778300000-workshop-storefront-email.ts'), 'utf8');
    assert.match(migration, /ADD COLUMN IF NOT EXISTS "showEmail" boolean NOT NULL DEFAULT true/);
    assert.match(fs.readFileSync(path.join(__dirname, '../src/plugins/multivendor/api/shop.graphql.ts'), 'utf8'), /contactEmail: String/);
});

test('Auditoría S6: la API pública no entrega la dirección, el teléfono ni las redes que el taller ocultó', async () => {
    const { ShopWorkshopStorefrontResolver } = require('../src/plugins/multivendor/api/workshop-storefront.resolver');
    const service = Object.create(WorkshopStorefrontService.prototype);
    service.connection = { getRepository: () => ({ findOne: async () => ({ showAddress: false, showPhone: false, showEmail: true, showWhatsapp: false, showSocial: false }) }) };
    service.requestCache = { get: (_ctx, _key, load) => load() };
    const resolver = new ShopWorkshopStorefrontResolver(service);
    const profile = { id: 3, address: 'El Pisque', contactPhone: '0975465465', adminEmail: 'taller@calzarte.test',
        socialLinks: { facebook: 'https://facebook.com/t', instagram: 'https://instagram.com/t', whatsapp: '0975465465', googleMaps: 'https://maps.app.goo.gl/x', website: 'https://t.ec' } };
    assert.equal(await resolver.address({}, profile), '');
    assert.equal(await resolver.contactPhone({}, profile), '');
    const links = await resolver.socialLinks({}, profile);
    assert.deepEqual([links.facebook, links.instagram, links.whatsapp, links.googleMaps, links.website], [undefined, undefined, undefined, undefined, undefined]);
    service.connection = { getRepository: () => ({ findOne: async () => null }) };
    assert.equal(await resolver.address({}, profile), 'El Pisque', 'sin personalización se muestra todo');
    assert.equal((await resolver.socialLinks({}, profile)).whatsapp, '0975465465');
});
