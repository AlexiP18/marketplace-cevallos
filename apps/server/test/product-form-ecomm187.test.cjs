const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const rules = require('../src/plugins/footwear-catalog/product-rules');
const vocab = require('../src/plugins/footwear-catalog/catalog-vocabulary');
const { WorkshopVocabularyService } = require('../src/plugins/footwear-catalog/services/workshop-vocabulary.service');
const { ProductCompletenessSubscriber, productSnapshot } = require('../src/plugins/footwear-catalog/services/product-completeness.subscriber');
const { footwearCustomFields } = require('../src/plugins/footwear-catalog/catalog-custom-fields');
const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

const complete = () => ({
    names: ['Botín Andes'], codigo: 'BA-01', assetCount: 1, genero: 'Mujer', tipo: 'Botines', estilo: 'Casual',
    combinacionesColores: [{ primarioNombre: 'Negro', primarioCodigo: '#000000' }],
    precioBase: 2500, rangoTallas: ['Grande_37_45'], capellada: ['Cuero'], suela: ['PVC'], pesoParKg: 0.9,
});

test('ECOMM-187: combinaciones repetidas por nombres o por códigos', () => {
    assert.equal(rules.hexFromColorCode('#ABC'), '#aabbcc');
    assert.equal(rules.hexFromColorCode('rgb(0, 0, 0)'), '#000000');
    assert.equal(rules.hexFromColorCode('cmyk(0%,0%,0%,100%)'), '#000000');
    assert.equal(rules.hexFromColorCode('negro'), '#000000');
    assert.equal(rules.hexFromColorCode('rgb(300,0,0)'), undefined);
    const repeated = rules.repeatedCombinations([
        { primarioNombre: 'Café', primarioCodigo: '#6f4e37', secundarioNombre: 'Beige', secundarioCodigo: '#f5f5dc' },
        { primarioNombre: ' cafe ', primarioCodigo: '#111111', secundarioNombre: 'BEIGE', secundarioCodigo: '#222222' },
        { primarioNombre: 'Oscuro', primarioCodigo: 'rgb(111,78,55)', secundarioNombre: 'Arena', secundarioCodigo: '#F5F5DC' },
        { primarioNombre: 'Café', primarioCodigo: '#6f4e37' },
        { primarioNombre: '', primarioCodigo: '' },
        { primarioNombre: '', primarioCodigo: '' },
    ]);
    assert.deepEqual(repeated, [{ index: 1, sameAs: 0, by: 'nombres' }, { index: 2, sameAs: 0, by: 'códigos' }]);
    assert.match(rules.repeatedCombinationMessage(repeated[1]), /El Color 3 repite al Color 1 \(mismos códigos\)/);
    // El campo personalizado rechaza las repetidas al guardar.
    const field = footwearCustomFields.Product.find(item => item.name === 'combinacionesColores');
    const message = field.validate([{ primarioNombre: 'Negro', primarioCodigo: '#000' }, { primarioNombre: 'Azabache', primarioCodigo: '#000000' }]);
    assert.match(JSON.stringify(message), /repite al Color 1/);
});

test('ECOMM-187: datos obligatorios de la ficha, en el orden de la ficha', () => {
    assert.deepEqual(rules.missingProductData(complete()), []);
    const empty = rules.missingProductData({ names: [''], assetCount: 0, combinacionesColores: [{ primarioNombre: 'Negro', primarioCodigo: '' }], precioBase: 0, rangoTallas: [], capellada: [' '] });
    assert.deepEqual(empty.map(item => item.key), ['nombre', 'codigo', 'peso', 'genero', 'tipo', 'estilo', 'fotos', 'colores', 'precioBase', 'rangoTallas', 'capellada', 'suela']);
    assert.equal(rules.missingProductMessage(empty.slice(0, 3)), 'Falta completar: nombre, código y peso por par con caja.');
    assert.equal(rules.missingProductMessage(empty.slice(6, 7)), 'Falta completar: al menos una foto.');
    assert.match(rules.tooManyAssetsMessage(5), /hasta 4 fotos y tiene 5\. Quita una\./);
    assert.equal(rules.MAX_PRODUCT_ASSETS, 4);
});

test('ECOMM-187: Otro ya no se ofrece en capelladas; los ocultos y heredados solo si el producto los tiene', () => {
    assert.ok(!vocab.DEFAULT_CAPELLADAS.some(option => option.value === 'Otro'));
    const v = vocab.buildVocabulary([
        { id: '1', kind: 'SUELA', value: 'TR', label: 'TR', hidden: true },
        { id: '2', kind: 'SUELA', value: 'EVA', label: 'EVA', removed: true },
        { id: '3', kind: 'SUELA', value: 'Poliuretano', label: 'Poliuretano', hidden: false },
        { id: '4', kind: 'RANGO_TALLA', value: 'Pequeno_21_26', label: 'Pequeño', removed: true },
    ]);
    assert.deepEqual(v.suelas.map(s => `${s.value}:${s.common ? 'común' : 'propia'}:${s.hidden ? 'oculta' : 'visible'}`),
        ['PVC:común:visible', 'TR:común:oculta', 'Caucho:común:visible', 'Poliuretano:propia:visible']);
    assert.ok(!v.ranges.some(range => range.value === 'Pequeno_21_26'));
    assert.deepEqual(vocab.removedCommonOptions([{ id: '2', kind: 'SUELA', value: 'EVA', label: 'EVA', removed: true }], 'SUELA').map(o => `${o.value}:${o.id}`), ['EVA:2']);
    assert.deepEqual(vocab.visibleOptions(v.suelas, 'SUELA', []).map(o => o.value), ['PVC', 'Caucho', 'Poliuretano']);
    assert.deepEqual(vocab.visibleOptions(v.suelas, 'SUELA', ['tr']).map(o => o.value), ['PVC', 'TR', 'Caucho', 'Poliuretano']);
    assert.deepEqual(vocab.visibleOptions(v.capelladas, 'CAPELLADA', ['Otro']).map(o => o.value), ['Cuero', 'Sintetico', 'Otro']);
    assert.deepEqual(vocab.visibleOptions(v.capelladas, 'CAPELLADA', 'Cuero').map(o => o.value), ['Cuero', 'Sintetico']);
});

/** Tabla en memoria de valores por canal; `used` simula productos del taller que usan un valor. */
function setup(rows = [], used = 0) {
    let nextId = 100;
    const repo = {
        find: async ({ where }) => rows.filter(row => (where.channelId === undefined || row.channelId === where.channelId) && (!where.kind || row.kind === where.kind)),
        save: async row => { if (!row.id) { row.id = nextId++; rows.push(row); } return row; },
        remove: async row => { rows.splice(rows.indexOf(row), 1); },
        query: async (sql, params) => { repo.lastQuery = { sql, params }; return [{ count: used }]; },
    };
    const service = new WorkshopVocabularyService({ getRepository: () => repo });
    const ctx = channelId => ({ channelId, channel: { code: channelId === 1 ? '__default_channel__' : `taller-${channelId}` } });
    return { service, rows, repo, ctx };
}

test('ECOMM-187: el taller oculta y elimina valores comunes solo para sí; un valor en uso no se elimina', async () => {
    const { service, rows, repo, ctx } = setup();
    const oculta = await service.setHidden(ctx(5), 'SUELA', 'tr', true);
    assert.deepEqual([oculta.channelId, oculta.value, oculta.hidden, oculta.removed], [5, 'TR', true, false]);
    // Oculto sigue siendo válido: los productos que la tienen no cambian.
    assert.equal(await service.validate(ctx(5), 'SUELA', ['TR']), undefined);
    const eliminada = await service.removeCommon(ctx(5), 'SUELA', 'EVA');
    assert.deepEqual([eliminada.value, eliminada.removed], ['EVA', true]);
    assert.match(await service.validate(ctx(5), 'SUELA', ['EVA']), /no es una suela de tu taller/);
    assert.equal(await service.validate(ctx(6), 'SUELA', ['EVA']), undefined, 'otro taller la sigue teniendo');
    assert.equal(await service.validate(ctx(1), 'SUELA', ['EVA']), undefined, 'el superadministrador acepta los comunes');
    assert.equal(await service.validate(ctx(5), 'CAPELLADA', ['Otro']), undefined, 'Otro sigue valiendo en productos anteriores');
    await assert.rejects(service.setHidden(ctx(5), 'SUELA', 'EVA', false), /Restaura ese valor/);
    await assert.rejects(service.save(ctx(5), { id: oculta.id, kind: 'SUELA', label: 'Otra TR' }), /comunes no se renombran/);
    await assert.rejects(service.removeCommon(ctx(5), 'SUELA', 'Inventada'), /Solo los valores comunes/);
    // Restaurar es borrar la fila del taller.
    assert.equal(await service.remove(ctx(5), eliminada.id), true);
    assert.deepEqual(rows.map(row => row.value), ['TR']);
    // La consulta de uso mira el producto y sus variantes vigentes, en cualquier grupo de suela del producto.
    const usada = setup([], 3);
    await assert.rejects(usada.service.removeCommon(usada.ctx(5), 'CAPELLADA', 'Cuero'), /No se puede eliminar la capellada «Cuero»: 3 productos la usan en sus datos o en sus variantes\. Elimina esos productos y sus variantes/);
    assert.deepEqual(usada.repo.lastQuery.params, [5, '%"Cuero"%', 'Cuero', 'calzado-capellada', 'calzado-capellada-%']);
    assert.match(usada.repo.lastQuery.sql, /v\."deletedAt" IS NULL/);
    assert.match(usada.repo.lastQuery.sql, /product_option_translation ot/, 'el nombre de la opción está en su traducción');
    assert.match(usada.repo.lastQuery.sql, /p\."deletedAt" IS NULL/);
    assert.equal(usada.rows.length, 0, 'en uso: no se guarda nada');
    const estilo = setup([], 1);
    await assert.rejects(estilo.service.removeCommon(estilo.ctx(5), 'ESTILO', 'Casual'), /1 producto lo usa\./);
    assert.deepEqual(estilo.repo.lastQuery.params, [5, 'Casual']);
    assert.ok(repo);
});

test('ECOMM-187: un rango común eliminado no se restaura si se cruza con uno propio; restablecer conserva el oculto', async () => {
    const { service, rows, ctx } = setup();
    const quitado = await service.removeCommon(ctx(5), 'RANGO_TALLA', 'Pequeno_21_26');
    assert.deepEqual([quitado.removed, quitado.sizeFrom], [true, null]);
    await service.save(ctx(5), { kind: 'RANGO_TALLA', label: 'Infantil', sizeFrom: 22, sizeTo: 25 });
    await assert.rejects(service.remove(ctx(5), quitado.id), /se cruza con Infantil \(22–25\)/);
    const oculto = await service.setHidden(ctx(5), 'RANGO_TALLA', 'Grande_37_45', true);
    await service.save(ctx(5), { id: oculto.id, kind: 'RANGO_TALLA', value: 'Grande_37_45', label: 'Grande', sizeFrom: 37, sizeTo: 46 });
    assert.equal(await service.remove(ctx(5), oculto.id), true);
    const fila = rows.find(row => row.value === 'Grande_37_45');
    assert.deepEqual([fila.hidden, fila.sizeFrom, fila.sizeTo], [true, null, null]);
});

test('ECOMM-187: el servidor rechaza fichas incompletas y más de 4 fotos', async () => {
    let handler;
    const events = { registerBlockingEventHandler: options => { handler = options.handler; } };
    const state = { assets: 1, product: null };
    const connection = { getRepository: (_ctx, entity) => entity.name === 'ProductAsset'
        ? { count: async () => state.assets }
        : { findOne: async () => state.product } };
    // ECOMM-219: la ficha completa también revisa que su código no repita el de otro producto del almacén.
    const checkedCodes = [];
    new ProductCompletenessSubscriber(events, connection, { assertUnique: async (_ctx, product) => { checkedCodes.push(product.customFields.codigo); } }).onApplicationBootstrap();
    const ctx = { apiType: 'admin', req: {} };
    const product = (fields, name = 'Botín') => ({ translations: [{ name }], customFields: fields });
    const full = complete();
    const fields = { codigo: full.codigo, genero: full.genero, tipo: full.tipo, estilo: full.estilo, combinacionesColores: full.combinacionesColores, precioBase: full.precioBase, rangoTallas: full.rangoTallas, capellada: full.capellada, suela: full.suela, pesoParKg: full.pesoParKg };
    state.product = product(fields);
    await handler({ type: 'created', ctx, entity: { id: 1 }, input: {} });
    assert.deepEqual(checkedCodes, [full.codigo]);
    state.product = product({ ...fields, pesoParKg: null, suela: [] });
    await assert.rejects(handler({ type: 'created', ctx, entity: { id: 1 }, input: {} }), /Falta completar: peso por par con caja y al menos una suela\./);
    await assert.rejects(handler({ type: 'updated', ctx, entity: { id: 1 }, input: { customFields: {} } }), /Falta completar/);
    // Habilitar desde la lista, procesos internos y la publicación automática no revisan los datos obligatorios.
    await handler({ type: 'updated', ctx, entity: { id: 1 }, input: { enabled: false } });
    await handler({ type: 'created', ctx: { apiType: 'admin' }, entity: { id: 1 }, input: {} });
    await handler({ type: 'created', ctx: { ...ctx, marketplacePublication: true }, entity: { id: 1 }, input: {} });
    await handler({ type: 'deleted', ctx, entity: { id: 1 }, input: {} });
    // Cambiar solo las fotos de un producto anterior incompleto no exige completar la ficha.
    await handler({ type: 'updated', ctx, entity: { id: 1 }, input: { assetIds: [] } });
    state.assets = 5;
    await assert.rejects(handler({ type: 'updated', ctx, entity: { id: 1 }, input: { assetIds: [] } }), /hasta 4 fotos y tiene 5/);
    await assert.rejects(handler({ type: 'updated', ctx, entity: { id: 1 }, input: { customFields: {} } }), /hasta 4 fotos y tiene 5/);
    // Un producto anterior con más de 4 fotos se sigue pudiendo habilitar, deshabilitar o asignar a un canal.
    await handler({ type: 'updated', ctx, entity: { id: 1 }, input: { enabled: false } });
    await handler({ type: 'updated', ctx, entity: { id: 1 }, input: undefined });
    assert.deepEqual(productSnapshot(product({ rangoTallas: ['A', 3], precioBase: '9' }), 2), {
        names: ['Botín'], codigo: null, assetCount: 2, genero: null, tipo: null, estilo: null, combinacionesColores: null,
        precioBase: null, rangoTallas: ['A'], capellada: null, suela: null, pesoParKg: null,
    });
});

test('ECOMM-187: bloques de la ficha (fotos, peso, aviso, variantes) y facetas fuera', () => {
    const index = read('footwear-catalog/dashboard/index.tsx');
    assert.match(index, /id: 'product-required-guard'[\s\S]{0,200}blockId: 'main-form', order: 'before'/);
    assert.match(index, /blockId: 'facet-values', order: 'replace'/, 'Clasificación ocupa el lugar de las facetas');
    // ECOMM-198: Fotos va en la columna principal; el bloque nativo de recursos sigue reemplazado (por uno vacío).
    assert.match(index, /column: 'main', position: \{ blockId: 'main-form', order: 'after' \} \},\s*component: ProductAssetsBlock/);
    assert.match(index, /blockId: 'assets', order: 'replace' \} \},\s*component: \(\) => null/);
    assert.match(index, /blockId: 'generate-variants', order: 'replace' \},\s*\},\s*component: ProductVariantsShortcut/);
    const shipping = read('shipping/dashboard/index.tsx');
    assert.match(shipping, /column: 'side', position: \{ blockId: 'facet-values', order: 'before' \}/, 'el peso queda encima de Clasificación');
    assert.match(read('shipping/shipping.plugin.ts'), /name: 'pesoParKg'[\s\S]{0,600}ui: \{ component: 'pair-weight-hidden-field' \}/);
    const weight = read('shipping/dashboard/product-pair-weight-block.tsx');
    assert.match(weight, /role="radiogroup" aria-label="Unidad del peso"/);
    assert.match(weight, /Equivale a/);
    const assets = read('footwear-catalog/dashboard/components/product-assets-block.tsx');
    assert.match(assets, /MAX_PRODUCT_ASSETS/);
    assert.match(assets, /fresh\.slice\(0, Math\.max\(0, free\)\)/, 'no agrega más de las que caben');
    const pricing = read('footwear-catalog/dashboard/components/product-pricing-input.tsx');
    assert.ok(pricing.indexOf('Agregar extra') < pricing.indexOf('data-extras-total'), 'el total de extras va bajo «Extras u otros ajustes»');
    const dialog = read('footwear-catalog/dashboard/components/workshop-vocabulary.tsx');
    assert.match(dialog, /setWorkshopCatalogValueHidden/);
    assert.match(dialog, /removeCommonWorkshopCatalogValue/);
    assert.match(dialog, /Comunes eliminados/);
    const stepper = read('shared/dashboard/number-stepper.tsx');
    assert.match(stepper, /ArrowUp/);
    assert.match(stepper, /Restar/);
    assert.doesNotMatch(stepper, /\s required=\{/, 'sin required nativo: el navegador detendría el envío antes del aviso');
    assert.doesNotMatch(dialog, /<label className="flex size-8/, 'la casilla «Mostrar» no va dentro de un label (se pulsaría dos veces)');
});
