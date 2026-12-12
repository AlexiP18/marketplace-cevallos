const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { Channel, CurrencyCode, LanguageCode, RequestContext } = require('@vendure/core');
const { fabric } = require('fabric');
const { LABEL_FIELDS, LABEL_FIELD_GROUPS, IMAGE_FIELDS, validLabelLink } = require('../src/plugins/labeling/shared/label-fields');
const { businessFields, labelFields, linkForQr, renderLabel, renderLabelBase } = require('../src/plugins/labeling/shared/label-renderer');
const { labelBusiness } = require('../src/plugins/labeling/services/label-business');
const { LabelPdfService } = require('../src/plugins/labeling/services/label-pdf.service');
const { LabelCodeService } = require('../src/plugins/labeling/services/label-code.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const variant = {
    id: '9', name: 'Samba 38', sku: 'SAM-38', priceWithTax: 4500, currencyCode: 'USD', customFields: {}, featuredAsset: null, stockLevels: [],
    product: { name: 'Samba', customFields: { codigo: 'SAM' }, featuredAsset: null },
    options: [{ name: '38', group: { code: 'calzado-talla' } }],
    businessLogo: { status: 'MISSING', logo: null, candidates: [], business: { name: 'Wonderland', phone: '099 123 4567', email: 'ventas@wonderland.ec', website: '', storefrontUrl: 'https://tienda.ec/es/workshops/wonderland', instagram: 'https://instagram.com/wonder', facebook: '', tiktok: '' } },
};

test('ECOMM-142: variables en cuatro pestañas, con las de Mi negocio, Producto y Códigos', () => {
    assert.deepEqual(LABEL_FIELD_GROUPS.map(group => group.label), ['Mi negocio', 'Producto', 'Códigos', 'General']);
    const keys = group => LABEL_FIELDS.filter(field => field.group === group).map(field => field.key);
    assert.deepEqual(keys('BUSINESS'), ['logoNegocio', 'nombreNegocio', 'paginaWeb', 'celular', 'email', 'qrInstagram', 'qrFacebook', 'qrTiktok']);
    assert.deepEqual(keys('PRODUCT'), ['producto', 'codigo', 'sku', 'talla', 'color', 'capellada', 'suela', 'precio', 'foto']);
    assert.deepEqual(keys('CODES'), ['qrLink', 'qrTaller', 'barcode', 'codigoBarras', 'qr']);
    assert.ok(IMAGE_FIELDS.includes('qrTaller') && !IMAGE_FIELDS.includes('celular'));
    assert.equal(validLabelLink(' https://wa.me/593991234567 '), 'https://wa.me/593991234567');
    assert.equal(validLabelLink('http://inseguro.ec'), null);
    assert.equal(validLabelLink('javascript:alert(1)'), null);
});

test('ECOMM-142: los datos del negocio llenan las variables y los QR de redes y del taller', () => {
    const business = labelBusiness({ businessName: 'Wonderland', contactPhone: '', adminEmail: 'ventas@wonderland.ec', slug: 'wonder land', socialLinks: { whatsapp: '099 123 4567', instagram: 'https://instagram.com/wonder', facebook: 'http://facebook.com/x', website: 'https://wonderland.ec' } }, 'https://tienda.ec/');
    assert.deepEqual(business, { name: 'Wonderland', phone: '099 123 4567', email: 'ventas@wonderland.ec', website: 'https://wonderland.ec', storefrontUrl: 'https://tienda.ec/es/workshops/wonder%20land', instagram: 'https://instagram.com/wonder', facebook: '', tiktok: '' });
    const fields = labelFields(variant);
    assert.deepEqual([fields.nombreNegocio, fields.celular, fields.email, fields.paginaWeb], ['Wonderland', '099 123 4567', 'ventas@wonderland.ec', 'tienda.ec/es/workshops/wonderland']);
    assert.equal(linkForQr('qrInstagram', fields), 'https://instagram.com/wonder');
    assert.equal(linkForQr('qrFacebook', fields), '', 'sin Facebook no hay QR');
    assert.equal(linkForQr('qrTaller', fields), 'https://tienda.ec/es/workshops/wonderland');
    assert.equal(linkForQr('qrLink', fields, 'https://calzarte.ec/promo'), 'https://calzarte.ec/promo');
    assert.equal(linkForQr('qrTaller', labelFields({ ...variant, businessLogo: { ...variant.businessLogo, business: { ...variant.businessLogo.business, storefrontUrl: 'http://localhost:3001/es/workshops/x' } } })), 'http://localhost:3001/es/workshops/x', 'en desarrollo la tienda es http');
    assert.deepEqual(businessFields(null).nombreNegocio, '');
});

function design(objects) {
    return JSON.stringify({ version: fabric.version, gridDensity: 1, objects, background: '#ffffff' });
}
const area = (field, grid, extra = {}) => new fabric.Group([new fabric.Rect({ width: 40, height: 40, fill: 'transparent', strokeWidth: 0 })], { left: 0, top: 0, data: { field, grid, paddingMm: 0, marginMm: 0, contentScale: 100, ...extra } }).toObject(['data']);

test('ECOMM-142: la etiqueta base no lleva el QR de alistamiento y dice dónde ponerlo; los QR fijos sí se dibujan', async () => {
    const draft = { name: 'x', widthMm: 60, heightMm: 40, design: design([area('qr', { fromColumn: 0, toColumn: 3, fromRow: 0, toRow: 3 }), area('qrInstagram', { fromColumn: 6, toColumn: 9, fromRow: 0, toRow: 3 })]) };
    const base = await renderLabelBase(draft, variant);
    assert.match(base.image, /^data:image\/png;base64,/);
    assert.equal(base.qr.length, 1);
    const place = base.qr[0];
    assert.ok(place.size > 0 && place.left >= 0 && place.top >= 0, JSON.stringify(place));
    assert.ok(place.size <= 4 * 60 * 4 / 12 + 0.01, 'cabe en las 4 columnas del área');
    assert.match(await renderLabel(draft, variant), /^data:image\/png;base64,/, 'la vista previa del lienzo sigue igual');
});

test('ECOMM-142: el código de barras se ve en el lienzo', async () => {
    const draft = { name: 'x', widthMm: 60, heightMm: 40, design: design([area('barcode', { fromColumn: 0, toColumn: 11, fromRow: 0, toRow: 3 })]) };
    const empty = { name: 'x', widthMm: 60, heightMm: 40, design: design([]) };
    const [withBarcode, blank] = await Promise.all([renderLabel(draft, variant), renderLabel(empty, variant)]);
    assert.ok(withBarcode.length > blank.length + 500, 'la imagen con el código tiene contenido');
});

test('ECOMM-142: los códigos de un lote se emiten en una sola inserción y se pueden repetir', async () => {
    const rows = [];
    const repo = {
        createQueryBuilder: alias => {
            if (!alias) return { insert: () => ({ values: values => ({ onConflict: () => ({ execute: async () => { for (const value of values) if (!rows.some(row => row.batchId === value.batchId && row.pairIndex === value.pairIndex)) rows.push(value); } }) }) }) };
            let params;
            const query = { where: (_sql, values) => { params = values; return query; }, orderBy: () => query, getMany: async () => rows.filter(row => row.batchId === params.batchId && row.pairIndex >= params.from && row.pairIndex <= params.to).sort((a, b) => a.pairIndex - b.pairIndex) };
            return query;
        },
    };
    const service = new LabelCodeService({ getRepository: () => repo });
    const ctx = { channelId: 2 };
    const first = await service.issueMany(ctx, 9, 'lote', 0, 3);
    assert.equal(first.length, 3);
    assert.ok(first.every(code => /^SBX1:/.test(code)));
    assert.deepEqual(await service.issueMany(ctx, 9, 'lote', 0, 3), first, 'un reintento devuelve los mismos códigos');
    await assert.rejects(service.issueMany({ channelId: 5 }, 9, 'lote', 0, 1), /no corresponde/);
});

function requestContext() {
    const channel = new Channel({ id: 7, code: 'taller', token: 'taller', defaultLanguageCode: LanguageCode.es, defaultCurrencyCode: CurrencyCode.USD, pricesIncludeTax: true });
    return new RequestContext({ apiType: 'admin', isAuthorized: true, authorizedAsOwnerOnly: false, channel, languageCode: LanguageCode.es });
}

test('ECOMM-142: el PDF dibuja una vez cada variante, emite los códigos en lote e informa el avance', async () => {
    const issued = [];
    const progress = [];
    const service = new LabelPdfService(
        { getRepository: () => ({ findOne: async () => ({ businessName: 'Wonderland', contactPhone: '099 123 4567', adminEmail: 'v@w.ec', slug: 'wonderland', socialLinks: {}, logo: null }) }) },
        { findOne: async (_ctx, id) => ({ ...variant, id, options: [{ name: '38', group: { code: 'calzado-talla' }, translations: [] }] }) },
        // ECOMM-207: el PDF pide también el código de barras de cada caja.
        { issueLabels: async (_ctx, variantId, batch, from, count) => { issued.push([variantId, from, count]); return Array.from({ length: count }, (_, index) => ({ code: `SBX1:${from + index}`, barcode: `SBC${String(from + index).padStart(12, '0')}` })); }, complete: async () => {}, markPrinted: async () => {}, markBatchesPrinted: async () => {} },
        { assetOptions: { assetStorageStrategy: { readFileToBuffer: async () => { throw new Error('sin imágenes'); } } } },
        { privateFiles: os.tmpdir(), storefrontUrl: 'https://tienda.ec' },
    );
    const input = {
        draft: { name: 'x', widthMm: 60, heightMm: 40, design: design([area('qr', { fromColumn: 0, toColumn: 3, fromRow: 0, toRow: 3 }), area('qrTaller', { fromColumn: 6, toColumn: 9, fromRow: 0, toRow: 3 })]) },
        layout: { paper: 'a4', columns: 2, rows: 5, marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0 },
        items: [{ variantId: '1', quantity: 4, copiesPerPair: 2 }, { variantId: '2', quantity: 3, copiesPerPair: 1 }], batchCode: 'lote',
    };
    const started = Date.now();
    const result = await service.build(requestContext(), input, percent => progress.push(percent));
    fs.rmSync(path.join(os.tmpdir(), result.name), { force: true });
    assert.deepEqual([result.labels, result.pages], [7, 1]);
    assert.deepEqual(issued, [['1', 0, 2], ['2', 2, 3]], 'dos pares de la primera variante (2 copias cada uno) y tres de la segunda');
    assert.equal(progress[0], 0);
    assert.equal(progress.at(-1), 100);
    assert.ok(progress.every((value, index) => index === 0 || value >= progress[index - 1]), 'el avance solo crece');
    assert.ok(Date.now() - started < 15000);
});

test('ECOMM-142: la plantilla rechaza un QR de enlace sin https y una variable desconocida', async () => {
    // ECOMM-208: Etiquetas imprime cajas de Bodega (`pairPrint`); la variante tiene una.
    const service = new LabelPdfService({}, { findOne: async () => ({}) }, { pairCount: async () => 1 }, {}, { privateFiles: os.tmpdir() });
    const ctx = { userHasAllPermissions: permissions => !permissions.includes('SuperAdmin') };
    const base = { layout: { paper: 'a4', columns: 1, rows: 1, marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0 }, items: [{ variantId: '1', quantity: 1 }], pairPrint: { onlyUnprinted: false } };
    // ECOMM-205: el diseño lleva también las variables obligatorias (QR de alistamiento y código de barras).
    const make = data => ({ ...base, draft: { name: 'x', widthMm: 60, heightMm: 40, design: JSON.stringify({ objects: [{ type: 'group', data }, { type: 'group', data: { field: 'qr' } }, { type: 'group', data: { field: 'barcode' } }] }) } });
    await assert.rejects(service.validate(ctx, make({ field: 'qrLink', link: 'http://x.ec' })), /https/);
    await assert.rejects(service.validate(ctx, make({ field: 'contrasena' })), /variable desconocida/);
    await service.validate(ctx, make({ field: 'qrLink', link: 'https://x.ec' }));
});

test('ECOMM-142: el editor tiene Editar y Eliminar junto a Guardar plantilla, pestañas y barra de avance', () => {
    const page = read('src/plugins/labeling/dashboard/labeling-page.tsx');
    // ECOMM-199: son botones de solo ícono en la barra del lienzo, junto al zoom.
    assert.match(page, /aria-label="Editar área"[^>]*onClick=\{\(\) => editSelectedArea\(\)\}[^>]*data-area-edit/);
    assert.match(page, /aria-label="Eliminar área"[^>]*onClick=\{removeSelectedArea\}[^>]*data-area-delete/);
    // ECOMM-168: «Guardar plantilla» pasó al pie del modal del editor.
    // Revisión del 2026-12-04: «Guardar plantilla» sin el QR avisa y no guarda (el servidor también lo rechaza, ver
    // labels-ecomm168); los grupos de variables van en acordeones. ECOMM-206: el aviso es un mensaje flotante.
    assert.match(page, /<DialogFooter[\s\S]*<Button disabled=\{busy\} onClick=\{requestSave\}>Guardar plantilla/);
    assert.match(page, /function requestSave\(\) \{\s+if \(warnMissingCodes\(\)\) return;\s+void save\(\);/, 'el aviso solo tras pulsar Guardar');
    assert.match(page, /const missing = \[!hasPickingQr && 'QR de alistamiento', !hasBarcode && 'Código de barras'\]/);
    assert.match(page, /LABEL_FIELD_GROUPS\.filter\(group => group\.id !== 'GENERAL'\)\.map\(group => <AccordionItem/);
    assert.match(page, /role="progressbar"/);
    assert.match(page, /progress => \{ if \(active\) setPdfProgress\(progress\); \}/);
    assert.match(read('src/plugins/shared/dashboard/file-jobs.ts'), /marketplaceFileJob\(id: \$id\) \{ state progress message result downloadUrl \}/);
    assert.match(read('src/plugins/marketplace/marketplace-file.service.ts'), /this\.labelPdf\.build\(ctx, job\.data\.input, percent => job\.updateProgress\(percent\)\)/);
});
