const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const bwipjs = require('bwip-js');
const sharp = require('sharp');
const { createLocatingDecoder, detectionBox, toLuminance } = require('../src/plugins/shared/dashboard/code-scan');
const { matchesPickLine, pickLineLabel } = require('../src/plugins/warehouse/dashboard/pick-line-search');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-145: el decodificador dice dónde está el QR y el recuadro lo cubre', async () => {
    const code = 'SBX1:3f6c2a1e-8b7d-4c2a-9e1f-0a1b2c3d4e5f';
    const png = await bwipjs.toBuffer({ bcid: 'qrcode', text: code, scale: 3, paddingwidth: 60, paddingheight: 40, backgroundcolor: 'FFFFFF' });
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const located = (await createLocatingDecoder(['qr']))(toLuminance(new Uint8ClampedArray(data), info.width, info.height), info.width, info.height);
    assert.equal(located.text, code);
    assert.ok(located.points.length >= 3, 'los patrones del QR');
    const box = detectionBox(located.points, info, info, info);
    // bwip-js mide el margen en módulos (×3 px): el QR va de 180 a ancho-180 y de 120 a alto-120.
    assert.ok(box.x >= 120 && box.x <= 180 && box.y >= 60 && box.y <= 120, JSON.stringify(box));
    assert.ok(box.x + box.width >= info.width - 180 && box.y + box.height >= info.height - 120, JSON.stringify({ box, info }));
});

test('ECOMM-145: el recuadro se ubica sobre el video mostrado con object-contain', () => {
    // Video 1280×720 analizado a 640×360 y mostrado en 640×480: franjas negras de 60 px arriba y abajo.
    const box = detectionBox([{ x: 160, y: 90 }, { x: 320, y: 270 }], { width: 640, height: 360 }, { width: 1280, height: 720 }, { width: 640, height: 480 }, 0);
    // Puntos en el video: (320,180)–(640,540), más 6 px; escala 0,5 y 60 px de franja arriba.
    assert.deepEqual(box, { x: 157, y: 147, width: 166, height: 186 });
    assert.equal(detectionBox([], { width: 1, height: 1 }, { width: 1, height: 1 }, { width: 1, height: 1 }), null);
});

test('ECOMM-145: busca líneas por pedido, producto, código o SKU, sin tildes', () => {
    const line = { orderCode: 'RRSS3MDLAQQ2HUER', productName: 'Botín Urban', productCode: 'BOT-01', variantName: 'Botín Urban 38 Café', sku: 'BOT-01-38-CAFE', scanned: 1, quantity: 2 };
    for (const query of ['rrss3', 'botin', 'bot-01', 'cafe 38', 'BOT-01-38', 'urban rrss']) assert.ok(matchesPickLine(line, query), query);
    assert.ok(!matchesPickLine(line, 'zapatilla'));
    assert.ok(matchesPickLine(line, '   '), 'sin texto muestra todas');
    assert.equal(pickLineLabel(line), 'RRSS3MDLAQQ2HUER · Botín Urban (BOT-01) · Botín Urban 38 Café · 1/2');
});

test('ECOMM-145/149: la cámara de alistamiento se cierra al validar; el buscador filtra los pedidos', () => {
    const page = read('src/plugins/warehouse/dashboard/picking-view.tsx');
    // ECOMM-149: la cámara se abre desde el botón de QR de cada pedido, en un diálogo. Desde la revisión del 2026-12-04
    // sigue abierta hasta validar todos los pares del pedido (antes se cerraba con cada par).
    assert.match(page, /<CodeScanner kinds=\{\['qr'\]\} continuous autoStart rejectedText=\{rejected\} onCode=\{value => scan\(scanning, value\)\}/);
    assert.doesNotMatch(page, /<CodeScanner[^>]*closeOnSuccess/, 'un par validado no cierra el modal');
    assert.match(page, /const scanningDone = Boolean\(scanning\) && pickComplete\(scanning\);/);
    assert.match(page, /if \(!scanningDone\) return;\s*const timer = window\.setTimeout\(\(\) => setScanningId\(''\), 900\);/);
    assert.match(page, /async function scan\(order: PickOrder, value: string\): Promise<boolean>/);
    assert.match(page, /showActionToast\(`Par validado en/);
    assert.match(page, /const shown = orders\.filter\(order => matchesPickOrder\(order, search\)\);/);
    assert.doesNotMatch(page, /<option value="">Selecciona pedido y variante<\/option>/, 'ya no es un desplegable');
    const scanner = read('src/plugins/shared/dashboard/code-scanner.tsx');
    assert.match(scanner, /if \(outcome === true && closeOnSuccess\) \{/);
    assert.match(scanner, /data-detection-overlay/);
    assert.match(read('src/plugins/warehouse/api/warehouse.graphql.ts'), /productName: String! productCode: String! variantName: String!/);
});
