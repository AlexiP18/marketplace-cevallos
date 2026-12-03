const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/labeling/dashboard', file), 'utf8');

// ECOMM-77: «Plantillas» arriba del lienzo y de las propiedades, en una sola fila con desplazamiento horizontal.
test('las plantillas van arriba, a todo el ancho, y el editor queda en tres columnas (ECOMM-179)', () => {
    const page = read('labeling-page.tsx');
    const strip = page.indexOf('<TemplateStrip');
    const canvas = page.indexOf('labelCanvas.current = element'); // ECOMM-168: el lienzo va en el modal del editor.
    assert.ok(strip > 0 && strip < canvas, 'TemplateStrip antes del lienzo');
    assert.match(page, /lg:grid lg:grid-cols-\[19rem_minmax\(0,1fr\)_20rem\] lg:overflow-hidden/);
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

// ECOMM-179 (antes ECOMM-158, arriba en una fila): «Propiedades de la etiqueta», con sus áreas, en la columna izquierda.
test('las propiedades de la etiqueta van en la columna izquierda, con las áreas y antes de las variables', () => {
    const page = read('labeling-page.tsx');
    const left = page.indexOf('data-label-left-column');
    const properties = page.indexOf('Propiedades de la etiqueta</h2>');
    const areas = page.indexOf('Áreas de la etiqueta</h3>');
    const variables = page.indexOf('data-label-variables');
    const canvas = page.indexOf('data-label-canvas-column');
    assert.equal(page.split('Propiedades de la etiqueta</h2>').length, 2, 'un solo bloque');
    assert.ok(left < properties && properties < areas && areas < variables && variables < canvas, 'propiedades (con áreas) y variables a la izquierda del lienzo');
    const block = page.slice(page.lastIndexOf('<section', properties), variables);
    for (const field of ['Nombre<input', 'Ancho<input', 'Alto<input', 'Margen<input', 'Cruces de corte', 'Densidad de cuadrícula']) assert.ok(block.includes(field), field);
    assert.doesNotMatch(block, /min-w-max|overflow-x-auto/, 'los campos se acomodan al ancho');
});
