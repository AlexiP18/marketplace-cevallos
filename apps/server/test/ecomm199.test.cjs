const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const history = require('../src/plugins/labeling/dashboard/label-history');
const grid = require('../src/plugins/footwear-catalog/dashboard/components/variant-grid');
const { LabelTemplateService } = require('../src/plugins/labeling/services/label-template.service');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
const page = read('labeling/dashboard/labeling-page.tsx');

test('ECOMM-199: los interruptores de cobro son controlados y parten de lo guardado', () => {
    const form = read('multivendor/dashboard/seller-profile-edit.tsx');
    assert.match(form, /const \[own, setOwn\] = useState\(defaultChecked\);/);
    assert.match(form, /<Switch name=\{name\} checked=\{checked \?\? own\}/);
    assert.match(form, /defaultChecked=\{profile\.paymentModalities\[name\]\}/);
});

test('ECOMM-199: deshacer y rehacer del lienzo', () => {
    let state = history.createHistory({ n: 0 });
    state = history.recordHistory(state, { n: 1 });
    state = history.recordHistory(state, { n: 2 });
    assert.equal(history.recordHistory(state, { n: 2 }), state, 'sin cambios no agrega un paso');
    state = history.undoHistory(state);
    assert.deepEqual(state.present, { n: 1 });
    state = history.redoHistory(state);
    assert.deepEqual(state.present, { n: 2 });
    state = history.undoHistory(history.undoHistory(state));
    assert.deepEqual(state.present, { n: 0 });
    assert.equal(history.undoHistory(state), state, 'en el inicio no hay más que deshacer');
    state = history.recordHistory(state, { n: 9 });
    assert.equal(state.future.length, 0, 'un cambio nuevo descarta lo que se podía rehacer');
    const merged = history.recordHistory(history.recordHistory(state, { n: 10 }), { n: 11 }, true);
    assert.deepEqual(history.undoHistory(merged).present, { n: 9 }, 'los cambios seguidos se deshacen juntos');
    let long = history.createHistory(0);
    for (let n = 1; n <= history.HISTORY_LIMIT + 20; n += 1) long = history.recordHistory(long, n);
    assert.equal(long.past.length, history.HISTORY_LIMIT);
});

test('ECOMM-199: editor de etiquetas', () => {
    assert.match(page, /<Dialog open=\{editorOpen\} disablePointerDismissal onOpenChange=\{\(open, details\) => \{ if \(!open && details\?\.reason === 'escape-key'\) return;/);
    assert.match(page, /<Switch checked=\{cutMarks\}/);
    assert.match(page, /<ul className="flex flex-wrap gap-1" data-label-field-list>/);
    assert.match(page, /if \(taken\.length\) \{\s+setFailure\(`No se puede colocar ahí: ese espacio ya lo usa/);
    assert.doesNotMatch(page, /asignado al área seleccionada|Área eliminada/, 'sin avisos por cada área');
    assert.match(page, /addEventListener\('wheel', onWheel, \{ passive: false \}\)/);
    assert.match(page, /\(event\.key === 'Delete' \|\| event\.key === 'Backspace'\) && selectedAreaId/);
    assert.match(page, /if \(target\.closest\('input, textarea, select, \[contenteditable="true"\]'\)\) return;/);
    assert.match(page, /lg:h-\[3\.75rem\] lg:overflow-y-auto" data-label-canvas-notes/, 'el pie del lienzo no cambia de alto');
    assert.match(page, /data-label-undo/);
    assert.match(page, /data-label-redo/);
    const renderer = read('labeling/shared/label-renderer.ts');
    assert.match(renderer, /\(object\.width \|\| 0\) > availableWidth \+ 0\.5/, 'el texto también se ajusta por ancho');
    assert.match(renderer, /if \(omitQr\) throw error; return null;/, 'el PDF sigue fallando si falta un recurso');
});

test('ECOMM-199: datos del almacén del canal activo para el lienzo', async () => {
    const queries = [];
    const connection = profile => ({ getRepository: () => ({ findOne: async query => { queries.push(query); return profile; } }) });
    const empty = await new LabelTemplateService(connection(null), {}, { storefrontUrl: 'https://tienda.ec' }).warehouseBusiness({ channelId: 7 });
    assert.deepEqual(empty, { status: 'NO_SELLER', logo: null, candidates: [], business: null });
    assert.deepEqual(queries[0].where, { channel: { id: 7 } });
    const profile = { businessName: 'Calzado A', contactPhone: '0999', adminEmail: 'a@b.ec', slug: 'calzado-a', socialLinks: { instagram: 'https://instagram.com/a' }, logo: null };
    const found = await new LabelTemplateService(connection(profile), {}, { storefrontUrl: 'https://tienda.ec' }).warehouseBusiness({ channelId: 7 });
    assert.equal(found.status, 'MISSING');
    assert.equal(found.business.instagram, 'https://instagram.com/a');
    assert.equal(found.business.tiktok, '');
});

test('ECOMM-199: la tabla muestra las combinaciones elegidas y conserva las que ya tienen variantes', () => {
    const option = id => ({ id, name: id });
    const colors = [option('negro'), option('cafe')], uppers = [option('cuero')], soles = [option('caucho'), option('tr')], sizes = [option('38')];
    const rows = grid.gridRows(colors, uppers, soles);
    assert.equal(grid.chosenRows(rows, null, sizes, []).length, 0, 'sin elegir no hay filas');
    assert.equal(grid.chosenRows(rows, grid.allCombinations(colors, uppers, soles), sizes, []).length, 4);
    const some = grid.chosenRows(rows, { colors: ['negro'], uppers: ['cuero'], soles: ['tr'] }, sizes, []);
    assert.deepEqual(some.map(row => row.key), ['negro|cuero|tr']);
    const existing = [{ id: 'v1', optionIds: ['cafe', '38', 'cuero', 'caucho'], stock: 3 }];
    assert.deepEqual(grid.chosenRows(rows, { colors: ['negro'], uppers: ['cuero'], soles: ['tr'] }, sizes, existing).map(row => row.key), ['negro|cuero|tr', 'cafe|cuero|caucho']);
    assert.deepEqual(grid.chosenRows(rows, null, sizes, existing).map(row => row.key), ['cafe|cuero|caucho']);
    const matrix = read('footwear-catalog/dashboard/components/editable-variant-matrix.tsx');
    // ECOMM-204: sin filas la elección ocupa la sección; después se abre en un modal sobre la tabla.
    assert.match(matrix, /if \(!rows\.length\) return chooser\(false\);/);
    assert.match(matrix, /const chooser = \(dialog: boolean\) => <CombinationChooser /);
    assert.match(matrix, /\{choosing && <Dialog open onOpenChange=\{open => \{ if \(!open\) setChoosing\(false\); \}\}>/);
    assert.match(matrix, /¿Qué combinaciones vas a manejar\?/);
});
