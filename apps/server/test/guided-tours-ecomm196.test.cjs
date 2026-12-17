const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const model = require('../src/plugins/shared/dashboard/guided-tour-model');
const { WAREHOUSE_TOURS, WELCOME_STEP_TOURS } = require('../src/plugins/multivendor/dashboard/warehouse-tours');

const plugins = path.join(__dirname, '../src/plugins');
const read = file => fs.readFileSync(path.join(plugins, file), 'utf8');
const sources = (dir => {
    const files = [];
    const walk = current => fs.readdirSync(current, { withFileTypes: true }).forEach(entry => {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.tsx')) files.push(fs.readFileSync(full, 'utf8'));
    });
    walk(dir);
    return files.join('\n');
})(plugins);

test('ECOMM-196: el progreso de cada persona registra recorridos hechos y descartados', () => {
    assert.deepEqual(model.parseProgress(null), { done: [], dismissed: [] });
    assert.deepEqual(model.parseProgress('no es json'), { done: [], dismissed: [] });
    assert.deepEqual(model.parseProgress('{"done":["panel",3],"dismissed":"x"}'), { done: ['panel'], dismissed: [] });
    let progress = model.recordTourEnd(model.EMPTY_PROGRESS, 'producto', false);
    assert.deepEqual(progress, { done: [], dismissed: ['producto'] });
    progress = model.recordTourEnd(progress, 'producto', true);
    assert.deepEqual(progress, { done: ['producto'], dismissed: [] }, 'terminarlo después lo marca como hecho');
    assert.deepEqual(model.recordTourEnd(progress, 'producto', true), progress, 'sin duplicados');
    assert.equal(model.tourProgressKey('7'), 'calzarte:guided-tours:7');
});

test('ECOMM-196: cada página ofrece su recorrido una sola vez, y nunca el del panel', () => {
    assert.equal(model.tourForPath(WAREHOUSE_TOURS, '/products/new').id, 'producto');
    assert.equal(model.tourForPath(WAREHOUSE_TOURS, '/products/42').id, 'producto');
    assert.equal(model.tourForPath(WAREHOUSE_TOURS, '/products'), undefined, 'la lista no es la ficha');
    assert.equal(model.tourForPath(WAREHOUSE_TOURS, '/warehouse/dispatch').id, 'pagos-despacho');
    assert.equal(model.tourToOffer(WAREHOUSE_TOURS, '/warehouse/receipts', model.EMPTY_PROGRESS).id, 'recepcion');
    assert.equal(model.tourToOffer(WAREHOUSE_TOURS, '/warehouse/receipts', { done: ['recepcion'], dismissed: [] }), undefined);
    assert.equal(model.tourToOffer(WAREHOUSE_TOURS, '/warehouse/receipts', { done: [], dismissed: ['recepcion'] }), undefined);
    assert.equal(model.tourToOffer(WAREHOUSE_TOURS, '/', model.EMPTY_PROGRESS), undefined);
    assert.equal(model.relativePath('/dashboard/products/new', '/dashboard'), '/products/new');
    assert.equal(model.relativePath('/dashboard', '/dashboard/'), '/');
    assert.equal(model.relativePath('/products', '/'), '/products');
});

test('ECOMM-196: los recorridos están bien definidos y apuntan a elementos que existen en el dashboard', () => {
    assert.deepEqual(model.tourDefinitionErrors(WAREHOUSE_TOURS), []);
    assert.deepEqual(model.tourDefinitionErrors([{ id: 'x', title: 'X', steps: [{ title: 'A', text: 'b', interactive: { instruction: 'Pulsa' } }] }]),
        ['x#1: paso interactivo sin elemento', 'x#1: el último paso no puede esperar un clic']);
    assert.deepEqual(WAREHOUSE_TOURS.map(tour => tour.id), ['panel', 'mi-almacen', 'producto', 'pagos-despacho', 'recepcion']);
    const marks = new Set([...sources.matchAll(/data-tour(?:=\{[^}]*?'|=")([a-z-]+)['"]/g)].map(match => match[1]));
    for (const tour of WAREHOUSE_TOURS) for (const step of tour.steps) for (const target of step.targets ?? []) {
        const mark = /\[data-tour="([a-z-]+)"\]/.exec(target)?.[1];
        if (mark) assert.ok(marks.has(mark), `${tour.id}: falta data-tour="${mark}" en el dashboard`);
    }
    const interactive = WAREHOUSE_TOURS.flatMap(tour => tour.steps.filter(step => step.interactive).map(step => `${tour.id}:${step.targets[0]}`));
    assert.deepEqual(interactive, ['producto:[data-tour="add-combination"]', 'pagos-despacho:[data-tour="dispatch-ship-tab"]']);
    for (const tour of Object.values(WELCOME_STEP_TOURS)) assert.ok(WAREHOUSE_TOURS.some(item => item.id === tour), tour);
});

test('ECOMM-196: driver.js (MIT) con textos en español, teclado, movimiento reducido y colores del tema', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
    assert.match(pkg.dependencies['driver.js'], /^\^?1\.14\./);
    const driverPkg = JSON.parse(fs.readFileSync(path.join(path.dirname(require.resolve('driver.js')), '../package.json'), 'utf8'));
    assert.equal(driverPkg.license, 'MIT');
    const engine = read('shared/dashboard/guided-tour.ts');
    for (const text of ["nextBtnText: 'Siguiente'", "prevBtnText: 'Anterior'", "doneBtnText: 'Terminar'", "closeBtnLabel: 'Cerrar el recorrido'", "progressText: '{{current}} de {{total}}'", 'allowKeyboardControl: true']) {
        assert.ok(engine.includes(text), text);
    }
    assert.match(engine, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
    assert.match(engine, /animate: !reduced,\s*smoothScroll: !reduced,/);
    assert.match(engine, /advanceOn: 'click' as const/);
    assert.match(engine, /skipMissingElement: true/);
    const css = read('shared/dashboard/guided-tour.css');
    assert.match(css, /background-color: var\(--popover\);/);
    assert.match(css, /min-block-size: 2rem;/);
    assert.match(css, /:focus-visible \{\s*outline: 2px solid var\(--ring\);/);
});

test('ECOMM-196: los recorridos son del dashboard del almacén y se abren desde la barra y la guía de bienvenida', () => {
    const index = read('multivendor/dashboard/index.tsx');
    assert.match(index, /\{ id: 'warehouse-tour-menu', component: WarehouseTourMenu, position: \{ itemId: 'alerts', order: 'before' \} \}/);
    assert.match(index, /\{ id: 'warehouse-guided-tours', location: 'layout', component: WarehouseGuidedTours \}/);
    const tours = read('multivendor/dashboard/warehouse-guided-tours.tsx');
    assert.match(tours, /const warehouse = !!channels\?\.length && !isSuperadmin\(channels\);/);
    assert.match(tours, /if \(!warehouse\) return null;/, 'el superadministrador no ve el menú');
    assert.match(tours, /document\.querySelector\('\[data-warehouse-welcome\], \.driver-popover'\)/, 'no se ofrece con la guía abierta');
    const welcome = read('multivendor/dashboard/warehouse-welcome.tsx');
    assert.match(welcome, /requestTour\('panel'\)/);
    assert.match(welcome, /\/>Mostrarme cómo\n/);
});
