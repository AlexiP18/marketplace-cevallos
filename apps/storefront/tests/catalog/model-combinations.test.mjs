import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('features/catalog/combinations.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
const c = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const v = (id, color, material, sole, size, stock) => ({id, color, material, sole, size, stockAvailable: stock});
// Sandalia Confort: 2 colores × 2 suelas, sin la combinación Café/TR.
const sandalia = [
    v('1', 'Negro', 'cuero', 'eva', '40', 3), v('2', 'Negro', 'cuero', 'eva', '38', 0), v('3', 'Negro', 'cuero', 'tr', '39', 2),
    v('4', 'Café', 'cuero', 'eva', '41', 0), v('5', 'Café', 'cuero', 'eva', '37', 0), v('6', 'Negro', 'cuero', 'eva', '9', 1),
];

test('un modelo se divide en sus combinaciones de color, capellada y suela, con tallas ordenadas (ECOMM-98)', () => {
    const combos = c.modelCombinations(sandalia);
    assert.deepEqual(combos.map(x => x.key), ['Negro|cuero|eva', 'Negro|cuero|tr', 'Café|cuero|eva']);
    assert.deepEqual(combos[0].variants.map(x => x.size), ['9', '38', '40'], 'orden numérico, no alfabético');
    assert.equal(c.initialCombination(combos).key, 'Negro|cuero|eva', 'la primera con stock');
    assert.equal(c.initialCombination([combos[2]]).key, 'Café|cuero|eva', 'sin stock, la primera');
    assert.equal(c.combinationStock(combos[0]), 4);
    assert.equal(c.combinationStock(c.modelCombinations([v('9', 'A', 'B', 'C', '38', null)])[0]), null, 'stock desconocido');
});

test('las opciones marcan si existen con las otras propiedades y elegir una cambia lo mínimo', () => {
    const combos = c.modelCombinations(sandalia);
    const negroEva = combos[0];
    assert.deepEqual(c.attributeOptions(combos, negroEva, 'color'), [{value: 'Negro', exact: true}, {value: 'Café', exact: true}]);
    assert.deepEqual(c.attributeOptions(combos, negroEva, 'sole'), [{value: 'eva', exact: true}, {value: 'tr', exact: true}]);
    assert.deepEqual(c.attributeOptions(combos, negroEva, 'material'), [{value: 'cuero', exact: true}], 'una sola capellada: sin selector');
    const negroTr = c.chooseCombination(combos, negroEva, 'sole', 'tr');
    assert.equal(negroTr.key, 'Negro|cuero|tr');
    assert.deepEqual(c.attributeOptions(combos, negroTr, 'color'), [{value: 'Negro', exact: true}, {value: 'Café', exact: false}], 'Café no existe con TR');
    assert.equal(c.chooseCombination(combos, negroTr, 'color', 'Café').key, 'Café|cuero|eva', 'cambia también la suela');
    assert.equal(c.chooseCombination(combos, negroTr, 'color', 'Azul').key, negroTr.key, 'un valor inexistente no cambia nada');
});

test('Mayorista B2B agrupa por modelo, elige la combinación en la tarjeta y no muestra la ubicación', () => {
    const store = read('features/catalog/store.tsx');
    assert.match(store, /filters\.modo === "b2b"\s*\? \[v\.channelCode, v\.productId\]\s*: \[v\.channelCode, v\.productId, v\.material, v\.color, v\.sole\]/);
    assert.match(store, /Math\.ceil\(data\.totalModels \/ CATALOG_MODELS_PER_PAGE\)/, 'se pagina por modelo');
    assert.match(store, /disabled=\{filters\.page >= totalPages\}/);
    const data = read('features/catalog/data.ts');
    assert.match(data, /take: CATALOG_MODELS_PER_PAGE,\s*skip: \(filters\.page - 1\) \* CATALOG_MODELS_PER_PAGE,/);
    assert.match(data, /totalItems totalModels workshops/);
    const card = read('features/catalog/components/product-card.tsx');
    assert.match(card, /const variants = combination\.variants;/, 'tallas, curva y cotización usan la combinación elegida');
    assert.match(card, /\{combinations\.length > 1 && \(\s*<fieldset/);
    assert.match(card, /\{mode !== "b2b" && \(\s*<div className="col-span-2">\s*<dt className="text-muted-foreground">\{t\("storage"\)\}/, 'sin ubicación en Mayorista B2B');
    assert.match(card, /setCounts\(\{\}\);/, 'cambiar de combinación reinicia la curva');
    for (const lang of ['es', 'en', 'de']) {
        const catalog = JSON.parse(read(`features/catalog/messages/${lang}.json`)).Catalog;
        for (const key of ['chooseCombination', 'combinationChangesOthers', 'sizesLabel']) assert.ok(catalog[key], `${lang} ${key}`);
    }
});
