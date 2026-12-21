import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const js = ts.transpileModule(read('features/products/related-categories.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
const {categoryLevels, collectRelated, RELATED_MAX} = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

const category = (id, slug, parent) => ({id, slug, parent: {id: parent}});
const boot = [category('11', 'calzado', '1'), category('12', 'hombre', '11'), category('16', 'hombre-botas', '12'), category('18', 'mujer', '11'), category('23', 'mujer-botas', '18')];
const related = (levels, shelves, current = 'x') => collectRelated(levels, current, async slug => shelves[slug] ?? [], item => item);

test('ECOMM-246: las categorías van de la más específica a la general, con las dos ramas juntas', () => {
    assert.deepEqual(categoryLevels(boot), [['hombre-botas', 'mujer-botas'], ['hombre', 'mujer'], ['calzado']]);
    assert.deepEqual(categoryLevels([]), []);
    assert.deepEqual(categoryLevels([{id: '1', slug: 'suelta', parent: null}]), [['suelta']]);
});

test('ECOMM-246: con pocos en su categoría se completa con la de arriba, sin repetir ni incluir el producto', async () => {
    const shelves = {'hombre-botas': ['x'], 'mujer-botas': ['x', 'a'], hombre: ['x', 'b', 'c'], mujer: ['a', 'd'], calzado: ['niño']};
    assert.deepEqual(await related(categoryLevels(boot), shelves), ['a', 'b', 'c', 'd']);
    assert.deepEqual(await related([['z'], ['hombre']], {z: ['a', 'b', 'c', 'd'], hombre: ['e']}), ['a', 'b', 'c', 'd'], 'con suficientes no sube');
});

test('ECOMM-246: la categoría general solo se usa si no hay otros relacionados', async () => {
    const levels = categoryLevels(boot);
    assert.deepEqual(await related(levels, {hombre: ['a'], calzado: ['niño']}), ['a']);
    assert.deepEqual(await related(levels, {calzado: ['x', 'niño']}), ['niño']);
    assert.equal((await related([['z']], {z: Array.from({length: 20}, (_, index) => `p${index}`)})).length, RELATED_MAX);
});

test('ECOMM-246: los relacionados van justo debajo del producto', () => {
    const page = read('features/products/routes/page.tsx');
    const at = page.indexOf('<RelatedProducts');
    assert.ok(at > page.indexOf('<ProductInfo ') && at < page.indexOf('trustBadges.fastShipping') && at < page.indexOf('<ReviewSection '));
    assert.equal(JSON.parse(read('features/products/messages/es.json')).Product.relatedProducts, 'Productos relacionados');
});

test('ECOMM-246: el reclamo cabe en la pantalla, con el título y los botones fuera del cuerpo que se desplaza', () => {
    const dialog = read('features/account/routes/reputation/claim-dialog.tsx');
    assert.match(dialog, /<DialogContent className="flex max-h-\[calc\(100dvh-2rem\)\] flex-col [^"]*overflow-hidden/);
    const body = dialog.indexOf('data-claim-body');
    assert.match(dialog, /min-h-0 flex-1 [^"]*overflow-y-auto[^"]*" data-claim-body/);
    assert.ok(dialog.indexOf('</DialogHeader>') < body && body < dialog.indexOf('<DialogFooter className="shrink-0'));
    assert.ok(dialog.indexOf('role="alert"') > dialog.indexOf('<DialogFooter'), 'el error se ve sin desplazar el cuerpo');
});
