import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('features/products/product-options.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
const {getSelectableOptionIds, sortSizeOptions, getDisplayOptionGroups} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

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
    assert.match(info, /if \(!deselecting && !selectableOptionIds\.has\(optionId\)\) return;/, 'la opción elegida se puede quitar aunque su fila esté limitada (ECOMM-153)');
    assert.match(info, /t\('clearSelection'\)/);
    // La guía conoce todos los números del producto (para el rango) y aparte los agotados en la combinación elegida.
    assert.match(info, /availableSizes=\{group\.options\.map\(option => normalizeSize\(option\.name\)\)\}/);
    assert.match(info, /soldOutSizes=\{group\.options\.filter\(option => !selectableOptionIds\.has\(option\.id\)\)/);
    const dialog = read('features/products/foot-measure-dialog.tsx');
    assert.match(dialog, /t\('sizeSoldOut', \{size\}\)/);
    assert.match(dialog, /available && !soldOut && <Button/);
});

test('las tallas de la ficha van de menor a mayor (ECOMM-117)', () => {
    const names = options => options.map(option => option.name);
    const sizes = ['43', '42', '41', '40', '39', '38,5'].map(name => ({id: name, name}));
    assert.deepEqual(names(sortSizeOptions('calzado-talla-81', sizes)), ['38,5', '39', '40', '41', '42', '43']);
    assert.deepEqual(names(sortSizeOptions('calzado-talla', [{name: '21'}, {name: '9'}])), ['9', '21'], 'orden numérico, no alfabético');
    assert.deepEqual(names(sortSizeOptions('calzado-color-81', [{name: 'Negro'}, {name: 'Café'}])), ['Negro', 'Café'], 'los demás grupos conservan su orden');
    const product = {
        variants: [{options: [{id: 'b'}]}, {options: [{id: 'a'}]}],
        optionGroups: [{id: 'g', code: 'calzado-talla-1', options: [{id: 'b', name: '41'}, {id: 'a', name: '39'}, {id: 'x', name: '40'}]}],
    };
    assert.deepEqual(names(getDisplayOptionGroups(product)[0].options), ['39', '41'], 'ordena y omite las tallas sin variante');
});
