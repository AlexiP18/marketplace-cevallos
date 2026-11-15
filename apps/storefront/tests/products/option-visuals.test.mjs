import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/features/products/option-visuals.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const {optionGroupKind, swatchColors, swatchBackground, COLOR_NAMES} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('identifica cada característica por el código del grupo (ECOMM-74)', () => {
    assert.equal(optionGroupKind('calzado-talla-88'), 'size');
    assert.equal(optionGroupKind('calzado-color-88'), 'color');
    assert.equal(optionGroupKind('calzado-capellada-88'), 'upper');
    assert.equal(optionGroupKind('calzado-suela-88'), 'sole');
    assert.equal(optionGroupKind('calzado-colores-88'), 'other');
    assert.equal(optionGroupKind('material'), 'other');
});

test('usa los colores registrados de la opción y, si no hay, los deduce del nombre', () => {
    assert.deepEqual(swatchColors('Negro / Blanco', [{nombre: 'Negro', codigo: '#000000'}, {nombre: 'Blanco', codigo: '#ffffff'}]), ['#000000', '#ffffff']);
    assert.deepEqual(swatchColors('Rojo', [{nombre: 'Rojo', codigo: 'red; top:0'}]), [COLOR_NAMES.rojo], 'un código inválido se ignora');
    assert.deepEqual(swatchColors('Gris / Azul', []), [COLOR_NAMES.gris, COLOR_NAMES.azul]);
    assert.deepEqual(swatchColors('Café', null), [COLOR_NAMES.cafe]);
    assert.deepEqual(swatchColors('Azul marino y Blanco'), [COLOR_NAMES['azul marino'], COLOR_NAMES.blanco]);
    assert.deepEqual(swatchColors('Negro - Rojo - Blanco - Azul'), [COLOR_NAMES.negro, COLOR_NAMES.rojo, COLOR_NAMES.blanco], 'hasta 3 colores');
    assert.deepEqual(swatchColors('Multicolor'), []);
});

test('arma el fondo del círculo solo con colores hexadecimales', () => {
    assert.equal(swatchBackground(['#111111']), '#111111');
    assert.equal(swatchBackground(['#111111', '#ffffff']), 'linear-gradient(135deg, #111111 50%, #ffffff 50%)');
    assert.equal(swatchBackground(['#111', '#fff', '#f00']), 'conic-gradient(#111 0 33.34%, #fff 0 66.67%, #f00 0)');
    assert.equal(swatchBackground([]), null);
    assert.equal(swatchBackground(['url(x)', 'red']), null);
});

test('la ficha muestra el círculo en las opciones de color y un ícono por característica', () => {
    const info = read('features/products/components/product-info.tsx');
    assert.match(info, /const GROUP_ICONS: Record<OptionGroupKind, LucideIcon> = \{size: Ruler, color: Palette, upper: Layers, sole: Footprints, other: Tag\}/);
    assert.match(info, /swatchBackground\(swatchColors\(option\.name, optionColors\[option\.id\]\)\)/);
    assert.match(read('features/products/routes/page.tsx'), /getProductOptionColors\(product\.slug\)/);
});
