const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const rules = require('../src/plugins/shipping/shipping-rules');
const phones = require('../src/plugins/shared/ecuador-mobile');
const support = require('../src/plugins/support/support-rules');
const { MarketplaceShippingService } = require('../src/plugins/shipping/services/marketplace-shipping.service');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

test('ECOMM-203: los colores de la variante admiten los de la paleta del taller', () => {
    const colores = footwearCustomFields.ProductVariant.find(field => field.name === 'colores');
    const nombre = colores.fields.find(field => field.name === 'nombre');
    assert.equal(nombre.options, undefined, 'sin la lista fija de 12 colores');
    assert.equal(colores.validate([{ nombre: 'Aqua Marina', codigo: '#3fb8af' }]), undefined);
    assert.match(colores.validate([{ nombre: 'Negro' }, { nombre: 'Blanco' }, { nombre: 'Rojo' }, { nombre: 'Azul' }]), /máximo de 3 colores/);
    assert.match(colores.validate([{ nombre: 'x'.repeat(61) }]), /hasta 60 caracteres/);
    assert.equal(colores.validate(null), undefined);
    const combinations = footwearCustomFields.Product.find(field => field.name === 'combinacionesColores');
    assert.deepEqual(combinations.fields.find(field => field.name === 'rangosTalla'), { name: 'rangosTalla', type: 'string', list: true });
    const base = { primarioNombre: 'Aqua Marina', primarioCodigo: '#3fb8af' };
    assert.equal(combinations.validate([{ ...base, rangosTalla: ['34-38'] }]), undefined);
    assert.equal(combinations.validate([base]), undefined, 'sin rangos: todos los del producto');
    assert.match(combinations.validate([{ ...base, rangosTalla: [5] }]), /rangos de talla/);
});

test('ECOMM-203: tallas que aplican a cada combinación, filtros y totales de la tabla', () => {
    const ranges = { '34': ['A'], '35': ['A'], '36': ['A', 'B'], '37': ['B'] };
    const rangesOf = size => ranges[size] ?? [];
    assert.equal(grid.sizeApplies('34', [], [], rangesOf), true, 'sin rangos marcados: todas');
    assert.equal(grid.sizeApplies('37', ['A'], [], rangesOf), false);
    assert.equal(grid.sizeApplies('36', ['A'], ['B'], rangesOf), false, 'debe estar en un rango que cumpla las dos');
    assert.equal(grid.sizeApplies('36', ['A', 'B'], ['B'], rangesOf), true);
    const option = (id, name = id) => ({ id, name });
    const rows = grid.gridRows([option('rojo'), option('azul')], [option('cuero')], [option('caucho'), option('pu')]);
    const sizes = ['34', '35', '36', '37'].map(size => option(`t${size}`, size));
    const colorRanges = { rojo: ['A'], azul: [] };
    const applies = (row, size) => grid.sizeApplies(size.name, colorRanges[row.color.id], [], rangesOf);
    const variants = [{ id: 'v1', optionIds: ['rojo', 't34', 'cuero', 'caucho'], stock: 4 }, { id: 'v2', optionIds: ['azul', 't37', 'cuero', 'pu'], stock: 0 }];
    const summary = grid.gridSummary(rows, sizes, variants, {}, applies);
    assert.equal(summary.combinations, 2 * 3 + 2 * 4, 'el rojo solo en el rango A (3 tallas), el azul en todas');
    const quantities = { [grid.cellKey(rows[0], sizes[3])]: '5', [grid.cellKey(rows[2], sizes[3])]: '2' };
    assert.equal(grid.gridTotals(rows, sizes, quantities, applies).total, 2, 'la talla 37 del rojo no se fabrica: no suma');
    const inRange = (size, range) => rangesOf(size.name).includes(range);
    // ECOMM-204: los filtros pasan a listas de opciones.
    let view = grid.filterGrid(rows, sizes, variants, { ...grid.NO_FILTERS, ranges: ['B'] }, applies, inRange);
    assert.deepEqual(view.sizes.map(size => size.name), ['36', '37']);
    assert.equal(view.rows.length, 4, 'el rojo tiene la 36 en el rango A y B');
    // ECOMM-204: «Sin existencias» deja las filas con alguna talla en 0 y, de las tallas, las que están en 0 en alguna fila.
    view = grid.filterGrid(rows, sizes, variants, { ...grid.NO_FILTERS, colors: ['rojo'], withoutStock: true }, applies, inRange);
    assert.deepEqual(view.rows.map(row => row.key), ['rojo|cuero|caucho', 'rojo|cuero|pu'], 'la fila con 4 pares en la 34 sigue: tiene la 35 y la 36 en 0');
    assert.deepEqual(view.sizes.map(size => size.name), ['34', '35', '36'], 'la 37 no se fabrica en rojo');
    assert.equal(view.withStock(rows[0], sizes[0]), true, 'la 34 con 4 pares queda vacía en su fila');
    assert.equal(view.withStock(rows[1], sizes[0]), false);
    view = grid.filterGrid(rows, sizes, variants, { ...grid.NO_FILTERS, soles: ['pu'] }, applies, inRange);
    assert.deepEqual(view.rows.map(row => row.color.id), ['rojo', 'azul']);
    assert.equal(grid.activeFilters({ ...grid.NO_FILTERS, colors: ['rojo'], withoutStock: true }), 2);
    assert.deepEqual(grid.allCombinations([option('rojo')], [option('cuero')], [option('pu')], ['A']), { colors: ['rojo'], uppers: ['cuero'], soles: ['pu'], ranges: ['A'] });
});

test('ECOMM-203: Gestionar variantes con rangos, filtros y columna fija; copiar tono y rangos por combinación', () => {
    // ECOMM-216: la tabla y los filtros están en el componente que comparte con «Ingreso del taller».
    const matrix = read('plugins/footwear-catalog/dashboard/components/editable-variant-matrix.tsx') + read('plugins/shared/dashboard/variant-grid-table.tsx');
    assert.match(matrix, /data-grid-filters/);
    assert.match(matrix, /Sin existencias/);
    assert.match(matrix, /Columna fija/);
    // ECOMM-206: la clase de la celda fija tiene dos variantes (cuerpo z-10; encabezado y pie fijos, z-30).
    assert.match(matrix, /const pinnedCell = \(edge: boolean\) => `sticky left-0 border-r \$\{edge \? 'z-30 bg-muted' : 'z-10 bg-background'\}`;/);
    assert.match(matrix, /group\('ranges', 'Rangos de talla', ranges\)/);
    assert.match(matrix, /No se fabrica en esta talla/);
    const combinations = read('plugins/footwear-catalog/dashboard/components/product-color-combinations-input.tsx');
    assert.match(combinations, /navigator\.clipboard\.writeText\(tone\)/);
    assert.match(combinations, /<CombinationRanges /);
    assert.match(read('plugins/footwear-catalog/dashboard/components/variant-matrix-model.ts'), /terciarioCodigo nombre rangosTalla \}/);
});

test('ECOMM-203: teléfonos de Ecuador y servicio de la operadora de courier', () => {
    assert.equal(phones.formatEcuadorLandline('032741234'), '03 274 1234');
    assert.equal(phones.formatEcuadorLandline('0962646958'), null);
    assert.equal(phones.maskEcuadorPhone('0327412345678', 'landline'), '03 274 1234');
    assert.equal(phones.maskEcuadorPhone('09626469581', 'mobile'), '096 264 6958');
    assert.equal(support.formatEcuadorPhone('03-274-1234'), '03 274 1234', 'Soporte usa el mismo formato de fijo');
    assert.deepEqual(rules.validCarrierContacts({ phone: '032741234', mobilePhone: '0962646958', whatsapp: '' }, 'COURIER').value, { phone: '03 274 1234', mobilePhone: '096 264 6958', whatsapp: '' });
    assert.match(rules.validCarrierContacts({}, 'COURIER').error, /fijo o el celular/);
    assert.equal(rules.validCarrierContacts({}, 'BUS').error, undefined, 'una cooperativa puede no tener teléfono');
    assert.match(rules.validCarrierContacts({ phone: '0962646958' }, 'BUS').error, /fijo/);
    assert.match(rules.validCarrierContacts({ mobilePhone: '0322' }, 'COURIER').error, /celular/);
    assert.match(rules.validCarrierContacts({ phone: '032741234', whatsapp: '12' }, 'COURIER').error, /WhatsApp/);
    assert.ok(rules.COURIER_SERVICE_OPTIONS.includes('Courier nacional'));
});

test('ECOMM-203: guardar una operadora exige el servicio y valida los teléfonos', async () => {
    const saved = [];
    const repo = {
        findOne: async () => null, count: async () => 0, save: async value => { saved.push(value); return { ...value, id: 9 }; },
        update: async () => ({}), findOneOrFail: async () => saved.at(-1),
    };
    const connection = { getRepository: (_ctx, entity) => entity.name === 'Asset' ? { findOne: async () => null } : repo };
    const service = new MarketplaceShippingService(connection, {}, {}, { rotation: async () => ({ round: 1, members: [] }) });
    const ctx = { channelId: 1, channel: { code: '__default_channel__' }, userHasPermissions: () => true };
    const rate = { zone: 'PROVINCIAL', includedKg: 2, basePrice: 300, extraKgPrice: 50, days: '1 día' };
    const input = { name: 'Servientrega', kind: 'COURIER', rates: [rate] };
    await assert.rejects(service.saveCarrier(ctx, { ...input, phone: '032741234' }), /servicio/);
    await assert.rejects(service.saveCarrier(ctx, { ...input, service: 'Courier nacional' }), /fijo o el celular/);
    await service.saveCarrier(ctx, { ...input, service: 'Courier nacional', phone: '(03) 274-1234', mobilePhone: '0962646958', whatsapp: '0962646958' });
    assert.deepEqual([saved.at(-1).phone, saved.at(-1).mobilePhone, saved.at(-1).whatsapp, saved.at(-1).service], ['03 274 1234', '096 264 6958', '096 264 6958', 'Courier nacional']);
});

test('ECOMM-203: Envíos del superadministrador, migración, Perspectivas y lienzo de Etiquetas', () => {
    const page = read('plugins/shipping/dashboard/shipping-page.tsx');
    assert.match(page, /\.filter\(item => !\(isBase && item === 'own'\)\)/, 'sin la pestaña Entrega propia');
    assert.match(page, /\{!isBase && <TabsContent value="own"/);
    assert.match(page, /enabled: !isBase, queryFn: \(\) => api\.query\(productWeightsQuery\)/, 'sin consultar productos');
    assert.match(page, /weightOnly=\{isBase\}/);
    assert.match(page, /data-carrier-search/);
    assert.match(page, /<NumberStepper ariaLabel=\{`\$\{RATE_FIELD_LABELS\[key\]\}/);
    assert.match(page, /<option value=\{OTHER_DAYS\}>Otro…<\/option>/);
    assert.match(page, /phoneField\('whatsapp', 'WhatsApp \(opcional\)', 'mobile'/);
    const migration = read('migrations/1791780800000-shipping-carrier-contacts.ts');
    assert.match(migration, /ADD "mobilePhone" character varying\(20\) NOT NULL DEFAULT '', ADD "whatsapp"/);
    assert.match(migration, /DROP COLUMN "whatsapp", DROP COLUMN "mobilePhone"/);
    assert.match(migration, /'\^5939', '09'/, 'un celular guardado con +593 también pasa a «celular»');
    assert.match(read('plugins/shipping/api/shipping.graphql.ts'), /mobilePhone: String!\n\s+whatsapp: String!/);
    assert.match(read('plugins/footwear-catalog/dashboard/catalog-fields.css'), /\[data-slot="card"\]:not\(\[data-insights-rows\] \*\):has\(> \[data-slot="card-content"\]:empty\)/);
    const labels = read('plugins/labeling/dashboard/labeling-page.tsx');
    assert.match(labels, /element\.offsetWidth - px\(style\.borderLeftWidth\)/, 'el lienzo se mide sin descontar las barras de desplazamiento');
    assert.doesNotMatch(labels, /setViewport\(\{ width: entries\[0\]\.contentRect\.width/);
});
