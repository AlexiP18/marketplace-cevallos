const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const bwipjs = require('bwip-js');
const sharp = require('sharp');
const { createLuminanceDecoder, formatsFor, normalizeScannedCode, toLuminance } = require('../src/plugins/shared/dashboard/code-scan');

/** Renderiza un símbolo como lo haría la cámara: imagen RGBA con margen blanco. */
async function frame(options) {
    const png = await bwipjs.toBuffer({ scale: 3, paddingwidth: 20, paddingheight: 20, backgroundcolor: 'FFFFFF', ...options });
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { gray: toLuminance(new Uint8ClampedArray(data), info.width, info.height), width: info.width, height: info.height };
}

test('lee el código de barras Code 128 con el SKU de la etiqueta', async () => {
    const sku = 'PV-1073FD634A124A938A54277A4147274E';
    const image = await frame({ bcid: 'code128', text: sku, height: 12 });
    const decode = await createLuminanceDecoder(['barcode']);
    assert.equal(decode(image.gray, image.width, image.height), sku);
});

test('lee el QR individual de alistamiento y no confunde formatos', async () => {
    const code = 'SBX1:3f6c2a1e-8b7d-4c2a-9e1f-0a1b2c3d4e5f';
    const image = await frame({ bcid: 'qrcode', text: code });
    assert.equal((await createLuminanceDecoder(['qr']))(image.gray, image.width, image.height), code);
    assert.equal((await createLuminanceDecoder(['barcode']))(image.gray, image.width, image.height), undefined);
});

test('un cuadro sin código no produce lectura', async () => {
    const decode = await createLuminanceDecoder(['qr', 'barcode']);
    assert.equal(decode(new Uint8ClampedArray(320 * 240).fill(255), 320, 240), undefined);
});

test('distingue el QR de alistamiento del SKU y normaliza su formato', () => {
    assert.deepEqual(normalizeScannedCode(' sbx1:3F6C2A1E-8B7D-4C2A-9E1F-0A1B2C3D4E5F '), { kind: 'label-qr', value: 'SBX1:3f6c2a1e-8b7d-4c2a-9e1f-0a1b2c3d4e5f' });
    assert.deepEqual(normalizeScannedCode('pv-10fb22ebae94b1c8507786fea0dc9dd'), { kind: 'sku', value: 'PV-10FB22EBAE94B1C8507786FEA0DC9DD' });
    assert.equal(normalizeScannedCode('   '), null);
    assert.deepEqual(formatsFor(['qr', 'qr']), ['qr_code']);
    assert.ok(formatsFor(['barcode']).includes('code_128'));
});
