import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('features/products/product-options.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
const {getSelectableOptionIds} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

// ECOMM-112: zapato con color (negro, café) y talla (38, 39, 40).
const groups = [
    {id: 'color', options: [{id: 'negro'}, {id: 'cafe'}]},
    {id: 'talla', options: [{id: '38'}, {id: '39'}, {id: '40'}]},
];
const v = (color, size, stockLevel) => ({stockLevel, options: [{id: color}, {id: size}]});
const variants = [
    v('negro', '38', 'IN_STOCK'), v('negro', '39', 'OUT_OF_STOCK'), v('negro', '40', 'LOW_STOCK'),
    v('cafe', '38', 'OUT_OF_STOCK'), v('cafe', '39', 'IN_STOCK'), v('cafe', '40', 'OUT_OF_STOCK'),
];
const selectable = selected => [...getSelectableOptionIds(variants, groups, selected)].sort();

test('sin selección solo se desactivan las opciones sin existencias en ninguna variante', () => {
    const all = [...variants, v('negro', '41', 'OUT_OF_STOCK')];
    const withSize41 = [groups[0], {id: 'talla', options: [...groups[1].options, {id: '41'}]}];
    assert.deepEqual([...getSelectableOptionIds(all, withSize41, {})].sort(), ['38', '39', '40', 'cafe', 'negro']);
});

test('al elegir un color se desactivan las tallas agotadas en ese color', () => {
    assert.deepEqual(selectable({color: 'negro'}), ['38', '40', 'cafe', 'negro']);
    assert.deepEqual(selectable({color: 'cafe'}), ['39', 'cafe', 'negro']);
});

test('la selección de la propia característica no bloquea cambiarla', () => {
    // Con talla 39 elegida, el negro queda desactivado (39 negro agotado), pero las otras tallas del café siguen
    // dependiendo solo del color: se puede cambiar de talla sin quitar antes la elegida.
    assert.deepEqual(selectable({color: 'cafe', talla: '39'}), ['39', 'cafe']);
    assert.deepEqual(selectable({talla: '39'}), ['38', '39', '40', 'cafe']);
});

test('LOW_STOCK cuenta como disponible y un producto agotado no deja nada elegible', () => {
    assert.ok(selectable({color: 'negro'}).includes('40'));
    assert.equal(getSelectableOptionIds(variants.map(x => ({...x, stockLevel: 'OUT_OF_STOCK'})), groups, {}).size, 0);
});

test('la ficha desactiva las opciones no elegibles y ofrece limpiar la selección', () => {
    const info = read('features/products/components/product-info.tsx');
    assert.match(info, /getSelectableOptionIds\(product\.variants, product\.optionGroups, selectedOptions\)/);
    assert.match(info, /disabled=\{unavailable\}/);
    assert.match(info, /if \(!selectableOptionIds\.has\(optionId\)\) return;/);
    assert.match(info, /t\('clearSelection'\)/);
    // La guía conoce todos los números del producto (para el rango) y aparte los agotados en la combinación elegida.
    assert.match(info, /availableSizes=\{group\.options\.map\(option => normalizeSize\(option\.name\)\)\}/);
    assert.match(info, /soldOutSizes=\{group\.options\.filter\(option => !selectableOptionIds\.has\(option\.id\)\)/);
    const dialog = read('features/products/foot-measure-dialog.tsx');
    assert.match(dialog, /t\('sizeSoldOut', \{size\}\)/);
    assert.match(dialog, /available && !soldOut && <Button/);
});
