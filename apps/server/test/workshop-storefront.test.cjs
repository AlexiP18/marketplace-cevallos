const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { AssetType } = require('@vendure/core');
const theme = require('../src/plugins/multivendor/workshop-theme');
const { WorkshopStorefrontService } = require('../src/plugins/multivendor/services/workshop-storefront.service');
const { AdminWorkshopStorefrontResolver } = require('../src/plugins/multivendor/api/workshop-storefront.resolver');
const { DEFAULT_WORKSHOP_STOREFRONT: base, mergeWorkshopStorefront: merge } = theme;

test('elige texto oscuro o blanco con contraste suficiente', () => {
    assert.equal(theme.readableTextColor('#ffffff'), '#111827');
    assert.equal(theme.readableTextColor('#0b1220'), '#ffffff');
    assert.equal(theme.readableTextColor('#f7f0e6', '#e8d6bd'), '#111827');
    for (const color of ['#9a3412', '#0f766e', '#facc15', '#2563eb', '#e5e7eb']) assert.ok(theme.contrastRatio(color, theme.readableTextColor(color)) >= 4.5, color);
});

test('la galería tiene fondos con CSS fijo y tono coherente con el texto', () => {
    const codes = theme.WORKSHOP_BACKGROUND_PRESETS.map(preset => preset.code);
    assert.equal(new Set(codes).size, codes.length);
    for (const preset of theme.WORKSHOP_BACKGROUND_PRESETS) {
        assert.doesNotMatch(preset.css, /[;{}<>]|javascript:|expression\(/i, preset.code);
        const resolved = theme.resolveWorkshopTheme({ ...base, backgroundType: 'PRESET', backgroundPreset: preset.code });
        assert.equal(resolved.backgroundCss, preset.css);
        assert.equal(resolved.textColor, preset.tone === 'dark' ? '#ffffff' : '#111827');
    }
});

test('arma degradado, color sólido e imagen solo con valores validados', () => {
    const gradient = merge(base, { backgroundType: 'GRADIENT', gradientFrom: '#0B1220', gradientTo: '#1E3A5F', gradientAngle: 90 }).value;
    assert.equal(theme.resolveWorkshopTheme(gradient).backgroundCss, 'linear-gradient(90deg, #0b1220 0%, #1e3a5f 100%)');
    assert.equal(theme.resolveWorkshopTheme(gradient).textColor, '#ffffff');
    const solid = merge(base, { backgroundType: 'SOLID', solidColor: '#fef3c7' }).value;
    assert.deepEqual(theme.resolveWorkshopTheme(solid).backgroundCss, '#fef3c7');
    const image = merge(base, { backgroundType: 'IMAGE', backgroundImageId: 12, overlayOpacity: 60 }).value;
    assert.equal(image.backgroundImageId, '12');
    assert.equal(theme.resolveWorkshopTheme(image).backgroundCss, null);
});

test('rechaza colores, fondos, ángulos, oscurecimiento y textos fuera de rango', () => {
    for (const input of [
        { primaryColor: 'red' }, { solidColor: '#fff' }, { gradientFrom: '#123456; background:url(x)' },
        { backgroundType: 'VIDEO' }, { backgroundPreset: 'otro' }, { gradientAngle: 400 }, { gradientAngle: 1.5 },
        { overlayOpacity: 5 }, { overlayOpacity: 95 }, { tagline: 'x'.repeat(141) }, { about: 'x'.repeat(1501) },
        { schedule: 'x'.repeat(201) }, { showPhone: 'no' }, { backgroundType: 'IMAGE', backgroundImageId: null },
    ]) assert.ok('error' in merge(base, input), JSON.stringify(input));
});

test('normaliza textos sin perder los párrafos de la descripción', () => {
    const { value } = merge(base, { tagline: '  Calzado  hecho\na mano ', about: ' Primera línea \r\n\n\n\nSegunda\u0007 línea ', schedule: 'Lun–Vie\t8:00–17:00' });
    assert.equal(value.tagline, 'Calzado hecho a mano');
    assert.equal(value.about, 'Primera línea\n\nSegunda línea');
    assert.equal(value.schedule, 'Lun–Vie 8:00–17:00');
});

function makeService({ permissions = ['UpdateSeller'], row = null, asset = { id: 12, type: AssetType.IMAGE, channels: [{ id: 6 }] } } = {}) {
    const saved = [];
    const profile = { id: 5, slug: 'nike', businessName: 'Nike', channel: { id: 6 } };
    const repos = {
        SellerProfile: { findOne: async ({ where }) => String(where.channel.id) === '6' ? profile : null },
        WorkshopStorefront: {
            findOne: async () => row,
            create: value => value,
            save: async value => { saved.push(value); row = { ...value, backgroundImage: value.backgroundImage }; return value; },
        },
        Asset: { findOne: async () => asset },
    };
    const connection = { getRepository: (_ctx, entity) => repos[entity.name] };
    const ctx = { channelId: 6, userHasAllPermissions: perms => perms.every(perm => permissions.includes(perm)) };
    return { service: new WorkshopStorefrontService(connection), saved, ctx };
}

test('sin configuración, el almacén ve los valores por defecto y la tienda recibe null', async () => {
    const { service, ctx } = makeService();
    const current = await service.current(ctx);
    assert.equal(current.slug, 'nike');
    assert.equal(current.storefront.configured, false);
    assert.equal(current.storefront.backgroundPreset, 'arena');
    assert.equal(await service.publicView(ctx, 5), null);
});

test('guarda la personalización del almacén del canal activo con su imagen', async () => {
    const { service, ctx, saved } = makeService();
    const result = await service.update(ctx, { backgroundType: 'IMAGE', backgroundImageId: '12', primaryColor: '#1D4ED8', tagline: 'Hecho en Cevallos' });
    assert.equal(saved[0].sellerProfile.id, 5);
    assert.equal(saved[0].backgroundImage.id, 12);
    assert.equal(saved[0].primaryColor, '#1d4ed8');
    assert.equal(result.storefront.configured, true);
    assert.equal(result.storefront.primaryForeground, '#ffffff');
    assert.equal((await service.publicView(ctx, 5)).tagline, 'Hecho en Cevallos');
});

test('rechaza imágenes de otro almacén, archivos que no son imágenes y usuarios sin UpdateSeller', async () => {
    const foreign = makeService({ asset: { id: 12, type: AssetType.IMAGE, channels: [{ id: 4 }] } });
    await assert.rejects(foreign.service.update(foreign.ctx, { backgroundType: 'IMAGE', backgroundImageId: '12' }));
    const binary = makeService({ asset: { id: 12, type: AssetType.BINARY, channels: [{ id: 6 }] } });
    await assert.rejects(binary.service.update(binary.ctx, { backgroundType: 'IMAGE', backgroundImageId: '12' }), /imagen válida/);
    const staff = makeService({ permissions: ['ReadProduct'] });
    await assert.rejects(staff.service.current(staff.ctx));
    await assert.rejects(staff.service.update(staff.ctx, { tagline: 'x' }));
    for (const state of [foreign, binary, staff]) assert.equal(state.saved.length, 0);
    const invalid = makeService();
    await assert.rejects(invalid.service.update(invalid.ctx, { primaryColor: 'blue' }), /#RRGGBB/);
});

test('si se elimina la imagen de fondo, la página vuelve al fondo predefinido', async () => {
    const { service, ctx } = makeService({ row: { ...base, backgroundType: 'IMAGE', backgroundImage: null, sellerProfile: { id: 5 } } });
    const view = await service.publicView(ctx, 5);
    assert.equal(view.backgroundType, 'PRESET');
    assert.ok(view.backgroundCss);
});

test('las operaciones de «Mi almacén» exigen UpdateSeller', () => {
    const proto = AdminWorkshopStorefrontResolver.prototype;
    for (const name of ['workshopBackgroundPresets', 'currentWorkshopStorefront', 'updateCurrentWorkshopStorefront']) assert.deepEqual(Reflect.getMetadata('__permissions__', proto[name]), ['UpdateSeller'], name);
});
