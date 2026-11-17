const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/labeling/dashboard', file), 'utf8');

// ECOMM-77: «Plantillas» arriba del lienzo y de las propiedades, en una sola fila con desplazamiento horizontal.
test('las plantillas van arriba, a todo el ancho, y el editor queda en dos columnas', () => {
    const page = read('labeling-page.tsx');
    const strip = page.indexOf('<TemplateStrip');
    const canvas = page.indexOf('ref={labelCanvas}');
    assert.ok(strip > 0 && strip < canvas, 'TemplateStrip antes del lienzo');
    assert.match(page, /@\[900px\]:grid-cols-\[minmax\(0,1fr\)_300px\]/);
    assert.doesNotMatch(page, /grid-cols-\[190px_minmax/, 'sin la columna lateral de plantillas');
});

test('la fila de plantillas no se parte y se recorre con botones', () => {
    const strip = read('template-strip.tsx');
    assert.match(strip, /className="mt-3 flex gap-2 overflow-x-auto pb-2"/);
    assert.match(strip, /aria-label="Plantillas anteriores"/);
    assert.match(strip, /aria-label="Plantillas siguientes"/);
    assert.match(strip, /scrollBy\(\{ left: direction \* rail\.current\.clientWidth \* 0\.8/);
    assert.match(strip, /querySelector<HTMLElement>\('\[aria-current="true"\]'\)\?\.scrollIntoView/);
});

// ECOMM-79: «Propiedades de la etiqueta» en la columna derecha, encima de las propiedades del área o variable.
test('las propiedades de la etiqueta van en la columna derecha, antes de las del área', () => {
    const page = read('labeling-page.tsx');
    const section = page.indexOf('<section className="min-w-0 space-y-4 rounded-md border p-4">');
    const aside = page.indexOf('<aside className="min-w-0 space-y-4">');
    const properties = page.indexOf('<h2 className="font-medium">Propiedades de la etiqueta</h2>');
    const areaPanel = page.indexOf('Selecciona un área del lienzo para editarla.');
    assert.equal(page.split('Propiedades de la etiqueta</h2>').length, 2, 'un solo bloque');
    assert.ok(section > 0 && section < aside, 'lienzo a la izquierda');
    assert.ok(aside < properties && properties < areaPanel, 'propiedades de la etiqueta arriba del panel del área');
    const block = page.slice(properties, areaPanel);
    for (const field of ['Nombre<input', 'Ancho<input', 'Alto<input', 'Margen (unidades)<input', 'Cruces de corte']) assert.ok(block.includes(field), field);
    assert.doesNotMatch(block, /min-w-max|overflow-x-auto/, 'los campos se acomodan al ancho de la columna');
});
