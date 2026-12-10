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
    // Revisión del 2026-12-04: columna izquierda más ancha (24rem) y columnas laterales plegables (4rem).
    assert.match(page, /lg:grid lg:grid-cols-\[var\(--label-left\)_minmax\(0,1fr\)_var\(--label-right\)\] lg:overflow-hidden/);
    assert.match(page, /'--label-left': leftCollapsed \? '4rem' : '24rem', '--label-right': rightCollapsed \? '4rem' : '20rem'/);
    assert.match(page, /<ColumnToggle side="left"[^>]*onToggle=\{\(\) => setLeftCollapsed\(true\)\} \/>/);
    assert.match(page, /<ColumnToggle side="right" collapsed=\{rightCollapsed\}[^>]*onToggle=\{\(\) => setRightCollapsed\(value => !value\)\} \/>/);
    assert.match(page, /aria-expanded=\{!collapsed\} aria-controls=\{controls\} aria-label=\{text\}/);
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

test('revisión 2026-12-04: Propiedades y Variables en pestañas; variables en acordeones, sin desbordar (ECOMM-199: una al lado de otra)', () => {
    const page = read('labeling-page.tsx');
    assert.match(page, /<TabsTrigger value="PROPERTIES">Propiedades<\/TabsTrigger><TabsTrigger value="VARIABLES">Variables<\/TabsTrigger>/);
    const properties = page.indexOf('<TabsContent value="PROPERTIES"');
    const variables = page.indexOf('<TabsContent value="VARIABLES"');
    assert.ok(properties < page.indexOf('data-label-properties') && page.indexOf('data-label-properties') < variables && variables < page.indexOf('data-label-variables'));
    assert.match(page, /<Accordion multiple value=\{variableGroups\}/);
    assert.match(page, /LABEL_FIELD_GROUPS\.filter\(group => group\.id !== 'GENERAL'\)\.map\(group => <AccordionItem key=\{group\.id\} value=\{group\.id\}>/);
    assert.match(page, /className="h-auto min-h-8 w-full justify-start gap-1\.5 whitespace-normal px-2 py-1\.5 text-left"/, 'el nombre se parte antes que salirse');
    // ECOMM-205: la insignia «Obligatorio» va en el QR de alistamiento y en el código de barras.
    assert.match(page, /<span className="min-w-0 break-words">\{field\.label\}<\/span>\{mandatory && <span className="shrink-0 /);
    assert.doesNotMatch(page, /variableTab/);
});
