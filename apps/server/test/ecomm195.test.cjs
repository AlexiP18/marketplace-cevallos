const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const vocab = require('../src/plugins/footwear-catalog/catalog-vocabulary');
const rules = require('../src/plugins/footwear-catalog/product-rules');
const { WorkshopVocabularyService } = require('../src/plugins/footwear-catalog/services/workshop-vocabulary.service');
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { DASHBOARD_BUNDLE_PATCHES } = require('../src/plugins/shared/dashboard/bundle-patches');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

/** Tabla en memoria de valores por canal; `used` simula productos del taller que usan un color. */
function setup(rows = [], used = 0) {
    let nextId = 100;
    const repo = {
        find: async ({ where }) => rows.filter(row => (where.channelId === undefined || row.channelId === where.channelId) && (!where.kind || row.kind === where.kind)),
        save: async row => { if (!row.id) { row.id = nextId++; rows.push(row); } return row; },
        remove: async row => { rows.splice(rows.indexOf(row), 1); },
        query: async (sql, params) => { repo.lastQuery = { sql, params }; return [{ count: used }]; },
    };
    const service = new WorkshopVocabularyService({ getRepository: () => repo });
    const ctx = channelId => ({ channelId, channel: { code: `taller-${channelId}` } });
    return { service, rows, repo, ctx };
}

test('ECOMM-195: la paleta de colores es un valor más del taller: comunes (los predefinidos) más los propios con su tono', () => {
    assert.ok(vocab.VOCABULARY_KINDS.includes('COLOR'));
    assert.deepEqual(vocab.DEFAULT_COLORES.map(color => color.value), Object.keys(rules.presetColors));
    assert.equal(vocab.DEFAULT_COLORES.find(color => color.value === 'Miel').code, '#d99a26');
    const v = vocab.buildVocabulary([
        { id: '1', kind: 'COLOR', value: 'Vino', label: 'Vino', colorCode: '#8b1e3f' },
        { id: '2', kind: 'COLOR', value: 'Rosa', label: 'Rosa', removed: true },
        { id: '3', kind: 'COLOR', value: 'Gris', label: 'Gris', hidden: true },
    ]);
    assert.equal(v.colores.find(color => color.value === 'Vino').code, '#8b1e3f');
    assert.equal(v.colores.some(color => color.value === 'Rosa'), false, 'un común eliminado no se ofrece');
    assert.equal(v.colores.find(color => color.value === 'Gris').hidden, true);
    assert.deepEqual(vocab.optionsOf(v, 'COLOR'), v.colores);
    assert.deepEqual(vocab.removedCommonOptions([{ id: '2', kind: 'COLOR', value: 'Rosa', label: 'Rosa', removed: true }], 'COLOR').map(color => color.value), ['Rosa']);
    assert.equal(vocab.KIND_NOUN.COLOR, 'color');
});

test('ECOMM-195: guardar un color exige su tono, lo pasa a HEX y no repite nombres', async () => {
    const { service, rows, ctx } = setup();
    await assert.rejects(service.save(ctx(5), { kind: 'COLOR', label: 'Vino' }), /tono del color/);
    const vino = await service.save(ctx(5), { kind: 'COLOR', label: ' Vino ', colorCode: 'rgb(139, 30, 63)' });
    assert.deepEqual([vino.value, vino.label, vino.colorCode, vino.channelId], ['Vino', 'Vino', '#8b1e3f', 5]);
    await assert.rejects(service.save(ctx(5), { kind: 'COLOR', label: 'vino', colorCode: '#000' }), /Ya existe el color «vino»/);
    await assert.rejects(service.save(ctx(5), { kind: 'COLOR', label: 'negro', colorCode: '#000' }), /Ya existe el color «negro»/, 'tampoco un común');
    const list = await service.list(ctx(5));
    assert.equal(list.length, 1);
    assert.equal(rows.length, 1);
});

test('ECOMM-195: un color en uso cambia de tono, no de nombre; un común no se edita; uno en uso no se elimina', async () => {
    const { service, rows, ctx, repo } = setup([{ id: 7, channelId: 5, kind: 'COLOR', value: 'Vino', label: 'Vino', colorCode: '#8b1e3f', hidden: false, removed: false }], 2);
    const toned = await service.save(ctx(5), { id: 7, kind: 'COLOR', label: 'Vino', colorCode: '#7a1a37' });
    assert.equal(toned.colorCode, '#7a1a37');
    await assert.rejects(service.save(ctx(5), { id: 7, kind: 'COLOR', label: 'Burdeos', colorCode: '#7a1a37' }), /No se puede cambiar el nombre del color «Vino»: 2 productos lo usan/);
    assert.match(repo.lastQuery.sql, /customFieldsCombinacionescolores/);
    assert.match(repo.lastQuery.sql, /primarioNombre[\s\S]*secundarioNombre[\s\S]*terciarioNombre/);
    assert.deepEqual(repo.lastQuery.params, [5, 'Vino']);
    await assert.rejects(service.remove(ctx(5), 7), /No se puede eliminar el color «Vino»: 2 productos lo usan en sus combinaciones de color/);
    await assert.rejects(service.removeCommon(ctx(5), 'COLOR', 'Negro'), /No se puede eliminar el color «Negro»/);
    rows.push({ id: 8, channelId: 5, kind: 'COLOR', value: 'Negro', label: 'Negro', colorCode: null, hidden: false, removed: false });
    await assert.rejects(service.save(ctx(5), { id: 8, kind: 'COLOR', label: 'Negro', colorCode: '#111' }), /Los colores comunes no se editan/);
});

test('ECOMM-195: un color sin uso cambia de nombre y su código pasa a ser el nombre nuevo', async () => {
    const { service, ctx } = setup([{ id: 7, channelId: 5, kind: 'COLOR', value: 'Vino', label: 'Vino', colorCode: '#8b1e3f', hidden: false, removed: false }], 0);
    const renamed = await service.save(ctx(5), { id: 7, kind: 'COLOR', label: 'Burdeos', colorCode: '#8b1e3f' });
    assert.deepEqual([renamed.value, renamed.label], ['Burdeos', 'Burdeos']);
});

test('ECOMM-195: hasta 20 combinaciones, con nombre opcional de hasta 40 caracteres', () => {
    const field = footwearCustomFields.Product.find(item => item.name === 'combinacionesColores');
    assert.ok(field.fields.some(item => item.name === 'nombre' && item.type === 'string'));
    const combination = index => ({ primarioNombre: `C${index}`, primarioCodigo: `#${String(index).padStart(6, '0')}` });
    assert.equal(rules.MAX_COLOR_COMBINATIONS, 20);
    assert.equal(field.validate(Array.from({ length: 20 }, (_, index) => combination(index))), undefined);
    assert.equal(field.validate(Array.from({ length: 21 }, (_, index) => combination(index))), 'Un producto admite hasta 20 combinaciones de color.');
    assert.equal(field.validate([{ ...combination(1), nombre: 'x'.repeat(41) }]), 'El nombre de una combinación admite hasta 40 caracteres.');
    assert.equal(field.validate([{ ...combination(1), nombre: 'Clásico' }]), undefined);
    assert.equal(rules.combinationTitle({ nombre: '  ' }, 2), 'Color 3');
    assert.equal(rules.combinationTitle({ nombre: 'Clásico' }, 0), 'Clásico');
});

test('ECOMM-195: el bloque de combinaciones usa la paleta, limita a 20 y las pestañas no tapan «Agregar color»', () => {
    const block = read('footwear-catalog/dashboard/components/product-color-combinations-input.tsx');
    assert.match(block, /<ColorSelect id=\{id\} colors=\{vocabulary\.colores\}/);
    assert.match(block, /<WorkshopVocabularyManager kind="COLOR" label="Administrar colores" \/>/);
    assert.match(block, /const full = combinations\.length >= MAX_COLOR_COMBINATIONS;/);
    assert.match(block, /group-data-horizontal\/tabs:h-auto/, 'el alto fijo de la lista de pestañas se anula');
    assert.doesNotMatch(block, /<TabsList[\s\S]{0,400}Agregar color[\s\S]{0,40}<\/TabsList>/);
    const select = read('footwear-catalog/dashboard/components/color-select.tsx');
    assert.match(select, /Ningún color coincide\. Agrégalo con «Administrar colores»\./);
    assert.match(select, /legacy: true/, 'un color fuera de la paleta se conserva');
});

test('ECOMM-195: Precios a ancho completo al final, con precio base y margen arriba y los ajustes en pestañas', () => {
    const pricing = read('footwear-catalog/dashboard/components/product-pricing-input.tsx');
    assert.match(pricing, /\{ value: 'rangoTallas', label: 'Rangos de talla' \}, \{ value: 'capellada', label: 'Capellada' \}, \{ value: 'suela', label: 'Suela' \}, \{ value: 'extras', label: 'Extras' \}/);
    assert.match(pricing, /<CardTitle>Precios<\/CardTitle>/);
    assert.ok(pricing.indexOf('product-base-price') < pricing.indexOf('<Tabs value={tab}'), 'precio base antes de las pestañas');
    // ECOMM-239: la tabla pasa a llamarse «Precios por configuración» porque ahora se edita.
    assert.ok(pricing.indexOf('<Tabs value={tab}') < pricing.indexOf('Precios por configuración'));
    const css = read('footwear-catalog/dashboard/catalog-fields.css');
    assert.match(css, /\[class\*="col-span-5"\]:has\(\[data-product-pricing\]\) \{\s*order: 1;/);
});

test('ECOMM-195: los modales de imagen y de valores del taller tienen título y botones fijos', () => {
    const patch = DASHBOARD_BUNDLE_PATCHES.find(item => item.id === 'rich-text-image-dialog-frame');
    assert.ok(patch);
    assert.equal('jsxs(DialogContent, { className: "sm:max-w-[525px]", children: ['.replace(patch.find, patch.replace),
        'jsxs(DialogContent, { className: "sm:max-w-[525px] dialog-fixed-frame", "data-rich-text-image-dialog": "", children: [');
    const css = read('shared/dashboard/dialog-frame.css');
    assert.match(css, /\.dialog-fixed-frame > div:not\(\[data-slot\]\) \{[^}]*overflow-y: auto;/);
    assert.match(css, /max-block-size: calc\(100dvh - 2rem\);/);
    assert.match(read('footwear-catalog/dashboard/components/workshop-vocabulary.tsx'), /<DialogContent className="dialog-fixed-frame sm:max-w-2xl"/);
});

test('ECOMM-195: el modal de pedidos pendientes es del almacén: no del superadministrador ni del canal principal', () => {
    const notice = read('warehouse/dashboard/pending-review-notice.tsx');
    assert.match(notice, /if \(!permissions \|\| !channelCode\) return false;/, 'sin permisos cargados no se decide');
    assert.match(notice, /return channelCode !== DEFAULT_CHANNEL_CODE && !permissions\.includes\('SuperAdmin'\);/);
    assert.match(notice, /const userId = user\?\.id && warehouse \? String\(user\.id\) : '';/);
    assert.match(notice, /if \(!isAuthenticated \|\| !userId \|\| !channelId\) return;/);
});

test('ECOMM-195: la guía de bienvenida es solo del dueño del taller activo y se cierra una vez', async () => {
    const updates = [];
    const profile = { id: 4, businessName: 'Calzado Andino', channel: { id: 9 }, welcomeCompletedAt: null };
    const service = Object.create(SellerProfileService.prototype);
    service.administratorService = { findOneByUserId: async (_ctx, userId) => (userId === 'dueño' ? { id: 3 } : userId === 'empleado' ? { id: 5 } : undefined) };
    service.findOneByAdministratorId = async (_ctx, id) => (id === 3 ? profile : null);
    // ECOMM-198: la respuesta incluye los pasos de la guía (vacíos para quien no es el dueño); la consulta de progreso se simula.
    service.connection = { getRepository: () => ({ update: async (where, patch) => { updates.push([where, patch]); Object.assign(profile, patch); }, query: async () => [{}] }) };
    const owner = await service.warehouseWelcome({ activeUserId: 'dueño', channelId: 9 });
    assert.deepEqual({ show: owner.show, businessName: owner.businessName }, { show: true, businessName: 'Calzado Andino' });
    assert.equal(owner.steps.length, 8);
    assert.deepEqual(await service.warehouseWelcome({ activeUserId: 'dueño', channelId: 1 }), { show: false, businessName: null, steps: [] }, 'en otro canal no');
    assert.deepEqual(await service.warehouseWelcome({ activeUserId: 'empleado', channelId: 9 }), { show: false, businessName: null, steps: [] }, 'un usuario del almacén no');
    assert.equal(await service.completeWarehouseWelcome({ activeUserId: 'empleado', channelId: 9 }), false);
    assert.equal(await service.completeWarehouseWelcome({ activeUserId: 'dueño', channelId: 9 }), true);
    assert.equal(updates.length, 1);
    assert.ok(updates[0][1].welcomeCompletedAt instanceof Date);
    assert.equal((await service.warehouseWelcome({ activeUserId: 'dueño', channelId: 9 })).show, false);
    await service.completeWarehouseWelcome({ activeUserId: 'dueño', channelId: 9 });
    assert.equal(updates.length, 1, 'cerrarla de nuevo no cambia la fecha');
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791780300000-workshop-colors-and-welcome.ts'), 'utf8');
    assert.match(migration, /ADD "welcomeCompletedAt" TIMESTAMP/);
    assert.match(migration, /u\."lastLogin" IS NOT NULL/, 'los talleres que ya entraron no la ven');
    assert.match(migration, /ADD "colorCode" character varying\(7\)/);
    const welcome = read('multivendor/dashboard/warehouse-welcome.tsx');
    // ECOMM-198: cada paso lleva su clave antes del título.
    assert.equal((welcome.match(/^    \{\n        key: '[a-z]+',\n        title: '/gm) ?? []).length, 8, 'ocho pasos');
    for (const route of ['/my-warehouse', '/my-storefront', '/digital-wallets', '/shipping', '/products/new', '/my-size-chart', '/warehouse/receipts', '/etiquetas', '/warehouse-users']) {
        assert.ok(welcome.includes(`to: '${route}'`), route);
    }
    assert.match(read('multivendor/dashboard/index.tsx'), /\{ id: 'warehouse-welcome', location: 'layout', component: WarehouseWelcome \}/);
    // ECOMM-198: la guía se abre desde la barra superior («Guía de inicio · N de 8») y desde «Recorridos», no desde Mi almacén.
    assert.match(welcome, /onClick=\{\(\) => window\.dispatchEvent\(new Event\(OPEN_WAREHOUSE_WELCOME\)\)\}/);
});
