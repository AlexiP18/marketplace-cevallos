const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins/labeling/dashboard', file), 'utf8');

// ECOMM-77: «Plantillas» arriba del lienzo y de las propiedades, en una sola fila con desplazamiento horizontal.
test('las plantillas van arriba, a todo el ancho, y el editor queda en dos columnas', () => {
    const page = read('labeling-page.tsx');
    const strip = page.indexOf('<TemplateStrip');
    const canvas = page.indexOf('Propiedades de la etiqueta');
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
