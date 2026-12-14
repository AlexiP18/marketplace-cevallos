const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const welcome = require('../src/plugins/multivendor/welcome-progress');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const rules = require('../src/plugins/shipping/shipping-rules');
const { SellerProfileService } = require('../src/plugins/multivendor/services/seller-profile.service');
const { MarketplaceShippingService, defaultOffered } = require('../src/plugins/shipping/services/marketplace-shipping.service');
const { ShippingCarrier } = require('../src/plugins/shipping/entities/shipping-carrier.entity');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
const readRoot = file => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');

test('ECOMM-198: cada paso de la guía se marca con los datos del almacén; el equipo es opcional', () => {
    const profile = { address: 'Av. Principal 1', contactPhone: '097 465 4654', socialLinks: { googleMaps: 'https://maps.app.goo.gl/x' }, logo: { id: 1 },
        paymentModalities: { transferenciaBancaria: true }, primaryBankAccount: { accountNumber: '2200' }, digitalWallets: [] };
    const facts = { profile, storefront: true, paypal: false, shipping: true, catalog: true, product: true, stock: true, team: false };
    const done = welcome.welcomeStepsDone(facts);
    assert.deepEqual(welcome.WELCOME_STEP_KEYS.filter(key => !done[key]), ['wallets', 'team']);
    assert.equal(welcome.welcomeStepsDone({ ...facts, paypal: true }).wallets, true, 'PayPal verificado cuenta como cobro');
    assert.equal(welcome.welcomeStepsDone({ ...facts, profile: { ...profile, primaryBankAccount: { accountNumber: ' ' } } }).profile, false, 'con transferencia hace falta la cuenta');
    assert.equal(welcome.welcomeStepsDone({ ...facts, profile: { ...profile, logo: null } }).storefront, false, 'la página pide el logo');
    const steps = keys => welcome.WELCOME_STEP_KEYS.map(key => ({ key, done: keys.includes(key) }));
    assert.deepEqual(welcome.welcomeProgress(steps(['profile', 'stock'])), { done: 2, total: 8, complete: false });
    assert.deepEqual(welcome.welcomeProgress(steps(welcome.WELCOME_STEP_KEYS.filter(key => key !== 'team'))), { done: 7, total: 8, complete: true }, 'sin equipo también termina');
    assert.deepEqual(welcome.welcomeProgress([]), { done: 0, total: 0, complete: false }, 'sin pasos (no es el dueño) no hay botón');
});

test('ECOMM-198: warehouseWelcome devuelve los pasos solo al dueño, con una consulta del canal del taller', async () => {
    const queries = [];
    const profile = { id: 4, businessName: 'Calzado Andino', channel: { id: 9 }, welcomeCompletedAt: new Date(), address: 'Calle 1', contactPhone: '0991112222',
        socialLinks: { googleMaps: 'https://maps.app.goo.gl/x' }, logo: null, paymentModalities: { transferenciaBancaria: false }, digitalWallets: [{ code: 'deuna' }] };
    const service = Object.create(SellerProfileService.prototype);
    service.administratorService = { findOneByUserId: async (_ctx, userId) => (userId === 'dueño' ? { id: 3 } : undefined) };
    service.findOneByAdministratorId = async () => profile;
    service.connection = { getRepository: () => ({ query: async (sql, params) => { queries.push([sql, params]); return [{ storefront: true, paypal: false, shipping: 't', catalog: false, product: true, stock: false, team: false }]; } }) };
    const result = await service.warehouseWelcome({ activeUserId: 'dueño', channelId: 9 });
    assert.equal(result.show, false, 'la guía cerrada no se abre sola, pero el progreso sigue');
    assert.deepEqual(result.steps.filter(step => step.done).map(step => step.key), ['profile', 'wallets', 'shipping', 'product']);
    assert.deepEqual(queries[0][1], [9, 4], 'canal y perfil del taller');
    assert.doesNotMatch(queries[0][0], /\b(INSERT|UPDATE|DELETE)\b/i, 'solo lectura');
    assert.deepEqual((await service.warehouseWelcome({ activeUserId: 'otro', channelId: 9 })).steps, []);
    assert.equal(queries.length, 1, 'sin dueño no se consulta el progreso');
    const schema = read('multivendor/api/admin.graphql.ts');
    assert.match(schema, /steps: \[WarehouseWelcomeStep!\]!/);
    assert.match(readRoot('../docs/architecture.md'), /ECOMM-198: `SellerProfileService\.warehouseWelcome`/);
});

test('ECOMM-198: «Guía de inicio · N de 8» en la barra superior y en «Recorridos»; el paso 5 explica el peso', () => {
    const index = read('multivendor/dashboard/index.tsx');
    assert.match(index, /\{ id: 'warehouse-welcome-progress', component: WarehouseWelcomeButton, position: \{ itemId: 'warehouse-tour-menu', order: 'before' \} \}/);
    const page = read('multivendor/dashboard/warehouse-welcome.tsx');
    assert.match(page, /if \(!progress\.total \|\| progress\.complete\) return null;/, 'desaparece al completar los pasos');
    assert.match(page, /<span className="tabular-nums">\{progress\.done\} de \{progress\.total\}<\/span>/);
    assert.match(page, /aria-label=\{`Guía de inicio: \$\{progress\.done\} de \$\{progress\.total\} pasos hechos`\}/);
    assert.match(page, /data-tour="welcome-guide"/);
    assert.match(page, /<span className="sr-only"> \(hecho\)<\/span>/, 'el paso hecho no depende solo del icono');
    assert.match(page, /bloque «Peso» de la ficha\. Es obligatorio, se escribe en kg o en lb/);
    assert.doesNotMatch(read('multivendor/dashboard/my-warehouse.tsx'), /OPEN_WAREHOUSE_WELCOME/, 'Mi almacén ya no tiene el botón');
    assert.match(read('multivendor/dashboard/warehouse-guided-tours.tsx'), /window\.dispatchEvent\(new Event\(OPEN_WAREHOUSE_WELCOME\)\)/);
});

test('ECOMM-198: Mi almacén con interruptores; Página en la tienda con logo, horario con interruptores y acciones bajo la vista previa', () => {
    const form = read('multivendor/dashboard/seller-profile-edit.tsx');
    assert.match(form, /paymentLabels\.map\(\(\[name, label\]\) => <SwitchRow key=\{name\} name=\{name\}/);
    assert.match(form, /<SwitchRow key=\{wallet\.code\} name=\{`wallet-\$\{wallet\.code\}`\}/);
    assert.match(form, /<SwitchRow label="Cuenta secundaria"[^>]*checked=\{hasSecondary\} onCheckedChange=\{setHasSecondary\} \/>/);
    assert.doesNotMatch(form, /type="checkbox" name=\{name\}|type="checkbox" checked=\{hasSecondary\}/);
    const schedule = read('multivendor/dashboard/schedule-editor.tsx');
    assert.match(schedule, /<Switch checked=\{!value\.closed\} onCheckedChange=\{open => onChange\(\{ \.\.\.value, closed: !open \}\)\} \/>/);
    assert.doesNotMatch(schedule, /type="checkbox"/);
    const page = read('multivendor/dashboard/my-warehouse.tsx');
    assert.match(page, /<SellerLogoPicker label="Logo del negocio" value=\{logo\}/);
    assert.match(page, /business: \{ logoAssetId: logo\?\.id \?\? null \}/, 'solo se envía el logo');
    assert.match(page, /<aside className="my-warehouse-preview[^"]*"[^>]*>[\s\S]*<StorefrontPreview[\s\S]*data-storefront-actions>[\s\S]*Guardar página[\s\S]*Restablecer valores[\s\S]*Ver mi página[\s\S]*<\/aside>/);
    assert.doesNotMatch(page, /showWholesaleLink|Catálogo mayorista/);
});

test('ECOMM-198: la tienda ya no muestra el enlace al catálogo mayorista en la página del taller', () => {
    const detail = readRoot('storefront/src/features/seller/workshops/routes/detail-page.tsx');
    assert.doesNotMatch(detail, /showWholesale|wholesaleCatalog|modo=b2b/);
    assert.doesNotMatch(readRoot('storefront/src/features/seller/workshops/data.ts'), /showWholesaleLink/);
});

test('ECOMM-198: una cooperativa de bus sin preferencia queda apagada; la migración conserva las que se ofrecían', () => {
    assert.equal(defaultOffered('BUS'), false);
    assert.equal(defaultOffered('COURIER'), true);
    assert.equal(defaultOffered('OWN_DELIVERY'), true);
    const carrier = values => Object.assign(new ShippingCarrier(), { active: true, logo: null, rates: [], channelId: null, ...values });
    const base = [carrier({ id: 1, kind: 'COURIER', name: 'Servientrega' }), carrier({ id: 2, kind: 'BUS', name: 'Coop. A' }), carrier({ id: 3, kind: 'BUS', name: 'Coop. B' })];
    const own = [carrier({ id: 10, channelId: 7, baseCarrierId: 2, kind: 'BUS', active: true })];
    const service = Object.create(MarketplaceShippingService.prototype);
    assert.deepEqual(service.effective(base, own).map(item => [item.id, item.offered]), [[1, true], [2, true], [3, false]]);
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791780400000-bus-carriers-opt-in.ts'), 'utf8');
    assert.match(migration, /base\.kind = 'BUS' AND base\.active/);
    assert.match(migration, /NOT EXISTS \(SELECT 1 FROM "shipping_carrier" pref/);
    assert.match(migration, /SELECT sp\."channelId", base\.id, base\.kind, base\.name, base\.service, true/);
    const page = read('shipping/dashboard/shipping-page.tsx');
    assert.match(page, /Habilitaste \{list\.filter\(carrier => carrier\.offered\)\.length\} de \{list\.length\}/);
});

test('ECOMM-198: «Envías desde» guarda solo el cantón y conserva el peso guardado', async () => {
    const saved = [];
    const row = { channelId: 7, originCanton: 'Cevallos', defaultPairWeightKg: 1.4 };
    const repo = { findOne: async () => row, save: async value => { saved.push({ ...value }); return value; }, find: async () => [] };
    const profile = { id: 1, allowsCombinedShipping: false };
    const connection = { getRepository: (_ctx, entity) => entity.name === 'SellerProfile' ? { findOne: async () => profile, save: async value => value } : repo };
    const service = new MarketplaceShippingService(connection, {}, {}, {});
    service.overview = async () => ({ isBase: false });
    const ctx = { channelId: 7, channel: { code: 'taller' }, userHasPermissions: () => false };
    await service.saveSettings(ctx, { originCanton: 'Ambato' });
    assert.deepEqual([saved[0].originCanton, saved[0].defaultPairWeightKg], ['Ambato', 1.4]);
    await assert.rejects(service.saveSettings(ctx, { originCanton: 'Ambato', defaultPairWeightKg: 0.01 }), /0,10 y 44 libras/);
    assert.match(read('shipping/api/shipping.graphql.ts'), /defaultPairWeightKg: Float communityShipping/);
});

test('ECOMM-198: Envíos en una fila, calculadora en dos columnas con el peso del producto, y entrega por opciones', () => {
    const page = read('shipping/dashboard/shipping-page.tsx');
    assert.match(page, /<TabsList className="flex h-auto w-full flex-nowrap gap-1/);
    assert.match(page, /const TAB_SHORT: Record<ShippingTab, string> = \{ calculator: 'Calcular', courier: 'Courier', bus: 'Bus', own: 'Propia' \};/);
    assert.match(page, /<CardContent className="grid gap-6 @3xl:grid-cols-\[minmax\(0,1fr\)_minmax\(0,1fr\)\]">/);
    assert.match(page, /products\(options: \{ take: 200, sort: \{ name: ASC \} \}\) \{ items \{ id name customFields \{ pesoParKg \} \} \}/);
    assert.match(page, /Math\.round\(pairCount \* pairWeightKg \* 1000\) \/ 1000/);
    assert.match(page, /<div className="@container mx-auto max-w-5xl space-y-4 p-4">/, 'las clases @md/@3xl necesitan un contenedor');
    assert.match(page, /data-calculator-best/, 'el más económico encabeza los resultados');
    assert.match(page, /\{deliveryTimeChoices\(row\.days\)\.map\(option => <option key=\{option\} value=\{option\}>\{option\}<\/option>\)\}/);
    assert.deepEqual(rules.deliveryTimeChoices('1 a 2 días'), [...rules.DELIVERY_TIME_OPTIONS]);
    assert.deepEqual(rules.deliveryTimeChoices('Martes y jueves').at(-1), 'Martes y jueves', 'un texto anterior se conserva');
});

test('ECOMM-198: tabla de combinaciones con subtotales, precio y resumen', () => {
    const colors = [{ id: 'c1', name: 'Negro' }, { id: 'c2', name: 'Café' }];
    const uppers = [{ id: 'u1', name: 'Cuero' }];
    const soles = [{ id: 's1', name: 'Caucho' }, { id: 's2', name: 'Suela' }];
    const sizes = [{ id: 't38', name: '38' }, { id: 't39', name: '39' }];
    const rows = grid.gridRows(colors, uppers, soles);
    assert.deepEqual(rows.map(row => row.key), ['c1|u1|s1', 'c1|u1|s2', 'c2|u1|s1', 'c2|u1|s2']);
    assert.deepEqual(grid.cellOptionIds(rows[0], sizes[1]), ['c1', 't39', 'u1', 's1']);
    assert.deepEqual(['', '0', '12', '999', '1000', '-1', '2.5', 'x'].map(grid.parseQuantity), [0, 0, 12, 999, null, null, null, null]);
    const quantities = { 'c1|u1|s1|t38': '3', 'c1|u1|s1|t39': '2', 'c2|u1|s2|t39': '5', 'c2|u1|s1|t38': 'x' };
    const totals = grid.gridTotals(rows, sizes, quantities);
    assert.deepEqual(totals.rows, { 'c1|u1|s1': 5, 'c1|u1|s2': 0, 'c2|u1|s1': 0, 'c2|u1|s2': 5 });
    assert.deepEqual(totals.columns, { t38: 3, t39: 7 });
    assert.equal(totals.total, 10);
    assert.deepEqual(totals.invalid, ['c2|u1|s1|t38']);
    const variants = [{ id: 'v1', optionIds: ['t38', 'u1', 's1', 'c1'], stock: 4 }, { id: 'v2', optionIds: ['c1', 't38'], stock: 9 }];
    assert.equal(grid.variantForCell(variants, ['c1', 't38', 'u1', 's1']).id, 'v1', 'el orden de las opciones no importa');
    assert.equal(grid.variantForCell(variants, ['c1', 't39', 'u1', 's1']), undefined);
    const summary = grid.gridSummary(rows, sizes, variants, quantities);
    assert.deepEqual({ ...summary, byColor: undefined }, { combinations: 8, existing: 1, toCreate: 2, pairsInStock: 4, pairsIncoming: 0, pairsToReceive: 10, byColor: undefined });
    assert.deepEqual(summary.byColor.map(item => [item.color, item.existing, item.possible, item.pairsToReceive]), [['Negro', 1, 4, 5], ['Café', 0, 4, 5]]);
    const price = grid.variantPrice({ precioBase: 2000, margenGanancia: 2500, ajustesRangoTalla: [{ rangoTalla: '35-40', ajuste: 100 }], ajustesCapellada: [{ capellada: 'Cuero', ajuste: 300 }],
        ajustesSuela: [{ suela: 'Caucho', ajuste: 0 }], extrasPrecio: [{ ajuste: 100 }] }, { range: '35-40', upper: 'Cuero', sole: 'Caucho' });
    assert.equal(price, 3125, '(2000 + 100 + 300 + 0 + 100) × 1,25');
});

test('ECOMM-198: Variantes a ancho completo con ingreso de pares; Fotos en la columna principal', () => {
    const index = read('footwear-catalog/dashboard/index.tsx');
    assert.match(index, /id: 'editable-footwear-variant-matrix',[\s\S]{0,200}column: 'full',/);
    assert.match(index, /id: 'product-color-combinations',[\s\S]*id: 'product-footwear-assets',\s*title: 'Fotos',\s*location: \{ pageId: 'product-detail', column: 'main', position: \{ blockId: 'main-form', order: 'after' \} \}/);
    assert.match(index, /id: 'native-product-assets-hidden',\s*location: \{ pageId: 'product-detail', column: 'side', position: \{ blockId: 'assets', order: 'replace' \} \},\s*component: \(\) => null/);
    // ECOMM-216: la tabla y los filtros están en el componente que comparte con «Ingreso del taller».
    const matrix = read('footwear-catalog/dashboard/components/editable-variant-matrix.tsx') + read('shared/dashboard/variant-grid-table.tsx');
    assert.match(matrix, /receiveWarehouseStock\(input: \$input\)/);
    // ECOMM-216: los pares entran a recepción, sin percha de destino.
    assert.match(matrix, /await api\.mutate\(receiveMutation, \{ input: \{ variantId, quantity: cell\.quantity, reason:/);
    // ECOMM-218: sin elegir destino; solo un rol sin Bodega crea variantes desde las celdas, y cualquiera con «Crear las que faltan».
    assert.doesNotMatch(matrix, /Ingreso de los pares|ONLY_CREATE|data-receipt-entry/);
    assert.match(matrix, /const onlyCreate = shelves === null;/);
    assert.match(matrix, /Crear las \$\{missingCells\.length\} variantes que faltan/);
    assert.match(matrix, /los pares entran a recepción con su QR/);
    // ECOMM-204: el rótulo del pie va en la primera columna fija para seguir a la vista al desplazar la tabla.
    assert.match(matrix, /<th scope="row" key=\{column\} style=\{pinStyle\(column\)\} className=\{`[^`]*`\}>Subtotal por talla<\/th>/);
    assert.match(matrix, />Subtotal<\/th>/);
    assert.match(matrix, /<GridSummaryView summary=\{summary\}/);
    assert.match(matrix, /role="region" aria-label="Combinaciones por talla" tabIndex=\{0\}/);
});

test('ECOMM-198: el registro lleva al celular repetido aunque el servidor lo devuelva con espacios', () => {
    const errors = readRoot('storefront/src/features/seller/registration/form-errors.ts');
    assert.match(errors, /\/celular \(\[\+\\d\]\[\\d\\s\(\)\.-\]\*\\d\) ya está registrado\/i/);
});
