import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const load = async path => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(read(path), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);
const rack = await load('features/collections/rack.ts');
const {measureShoe} = await load('features/products/shoe-box.ts');

/** Foto RGB de fondo claro con rectángulos oscuros: `[x0, y0, x1, y1]`, límites incluidos. */
function photo(w, h, shapes, paper = 250, ink = 40) {
    const pixels = new Uint8Array(w * h * 3).fill(paper);
    for (const [x0, y0, x1, y1] of shapes) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pixels.fill(ink, (y * w + x) * 3, (y * w + x) * 3 + 3);
    return pixels;
}

test('ECOMM-245: la caja del calzado quita el blanco de la foto sin recortarla', () => {
    assert.deepEqual(measureShoe(photo(100, 80, [[20, 30, 69, 59]]), 100, 80), {ratio: 1.67, width: 200, left: -40, top: -100, brightness: 1.02});
    // Una suela separada del resto sigue contando; una mota y una raya en el borde de la foto, no.
    assert.equal(measureShoe(photo(100, 80, [[20, 30, 69, 59], [20, 62, 69, 64]]), 100, 80).ratio, 1.43, 'la suela suelta alarga la caja');
    assert.deepEqual(measureShoe(photo(100, 80, [[20, 30, 69, 59], [90, 5, 91, 6], [0, 0, 0, 79]]), 100, 80), measureShoe(photo(100, 80, [[20, 30, 69, 59]]), 100, 80));
});

test('ECOMM-245: una foto con escena o de fondo oscuro no se mide y se muestra completa', () => {
    assert.equal(measureShoe(photo(100, 80, [[20, 30, 69, 59]], 120), 100, 80), null, 'fondo oscuro');
    assert.equal(measureShoe(photo(100, 80, [[0, 0, 99, 40]]), 100, 80), null, 'la escena llega a los bordes');
    assert.equal(measureShoe(photo(100, 80, []), 100, 80), null, 'sin contorno');
    assert.equal(measureShoe(new Uint8Array(12), 2, 2), null, 'demasiado chica');
    const shoe = read('features/products/shoe-photo.tsx');
    assert.match(shoe, /if \(!photo\.box\) return <Image \{\.\.\.image\} alt="" className="shoe-scene"\/>;/, 'sin medida, la foto entera');
});

test('ECOMM-245: la percha elige un zapato por estilo, sin repetirlo y que diga su estilo', () => {
    assert.equal(rack.namesStyle('Botas', 'Bota Trekking'), true);
    assert.equal(rack.namesStyle('Zapatillas', 'Zapatilla Aero'), true);
    assert.equal(rack.namesStyle('Botas / Botines', 'Botín Chelsea'), true, 'sin tildes ni plural');
    assert.equal(rack.namesStyle('Casual', 'Oxford Clásico'), false);
    const groups = [{id: 'botas', label: 'Botas'}, {id: 'zapatillas', label: 'Zapatillas'}, {id: 'casual', label: 'Casual'}];
    const models = [
        {id: '1', name: 'Bota Trekking', image: 'bota.jpg', collectionIds: ['botas', 'zapatillas']},
        {id: '2', name: 'Zapatilla Aero', image: 'aero.jpg', collectionIds: ['zapatillas']},
        {id: '3', name: 'Oxford Clásico', image: 'rota.jpg', collectionIds: ['casual']},
    ];
    const photos = new Map([['bota.jpg', {box: {}}], ['aero.jpg', {box: {}}]]);
    const picked = rack.pickModels(groups, models, photos);
    assert.equal(picked.get('botas').model.name, 'Bota Trekking');
    assert.equal(picked.get('zapatillas').model.name, 'Zapatilla Aero', 'el calzado unisex no se repite en la línea');
    assert.equal(picked.get('casual'), null, 'una foto que no carga no entra');
    const measured = rack.pickModels([{id: 'botas', label: 'Botas'}], [
        {id: '4', name: 'Bota Andina', image: 'escena.jpg', collectionIds: ['botas']},
        {id: '5', name: 'Chelsea', image: 'estudio.jpg', collectionIds: ['botas']},
    ], new Map([['escena.jpg', {box: null}], ['estudio.jpg', {box: {}}]]));
    assert.equal(measured.get('botas').model.name, 'Chelsea', 'primero una foto que se pudo medir');
    assert.deepEqual(rack.candidatePhotos(groups, models, 1), ['bota.jpg', 'aero.jpg', 'rota.jpg']);
});

test('ECOMM-245: el título largo se parte en dos líneas parejas y su primera letra se alinea con el borde', () => {
    assert.deepEqual(rack.titleLines('Hombre'), ['Hombre']);
    assert.deepEqual(rack.titleLines('Primeros pasos'), ['Primeros', 'pasos']);
    assert.deepEqual(rack.titleLines('Botas / Botines'), ['Botas /', 'Botines']);
    assert.deepEqual(rack.titleLines('Multideportivas'), ['Multideportivas'], 'una sola palabra queda entera');
    assert.equal(rack.sideBearing('Hombre'), .062);
    assert.equal(rack.sideBearing('Ébano'), .062, 'con tilde cuenta la letra base');
    assert.equal(rack.sideBearing('Casual'), .031);
    assert.equal(rack.sideBearing('Zapatillas'), 0);
});
