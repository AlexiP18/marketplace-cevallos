import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {PROOF_IMAGE_MAX_SIDE, PROOF_IMAGE_TARGET_BYTES, PROOF_MAX_BYTES, fitWithin, kilobytes, proofFilePlan} from '../../src/features/catalog/proof-rules.mjs';

const root = path.join(import.meta.dirname, '..', '..', 'src');
const read = file => readFileSync(path.join(root, file), 'utf8');
const file = (type, kb) => ({type, size: kb * 1024});

test('ECOMM-192: un solo comprobante; las imágenes pesadas se comprimen y el PDF mantiene 512 KB', () => {
    assert.equal(proofFilePlan([file('image/jpeg', 1712)]), 'compress', 'la foto de 1712 KB del reporte');
    assert.equal(proofFilePlan([file('image/png', 200)]), 'keep', 'una captura liviana se envía tal cual');
    assert.equal(proofFilePlan([file('image/webp', 100)]), 'compress', 'el servidor no admite WebP: se pasa a JPG');
    assert.equal(proofFilePlan([file('application/pdf', 400)]), 'keep');
    assert.equal(proofFilePlan([file('application/pdf', 600)]), 'pdf-too-large');
    assert.equal(proofFilePlan([file('image/jpeg', 25 * 1024)]), 'image-too-large');
    assert.equal(proofFilePlan([file('image/gif', 10)]), 'type');
    assert.equal(proofFilePlan([file('image/jpeg', 100), file('image/jpeg', 100)]), 'too-many');
    assert.equal(proofFilePlan([]), 'type');
    assert.equal(PROOF_MAX_BYTES, 524288, 'el mismo tope que valida el servidor');
    assert.ok(PROOF_IMAGE_TARGET_BYTES * 4 / 3 + 30 < 720000, 'la imagen comprimida en base64 cabe en el tope del servidor');
});

test('ECOMM-192: la imagen se reduce a 1600 px de lado mayor sin deformarse ni agrandarse', () => {
    assert.equal(PROOF_IMAGE_MAX_SIDE, 1600);
    assert.deepEqual(fitWithin(1170, 2532, 1600), {width: 739, height: 1600});
    assert.deepEqual(fitWithin(4000, 3000, 1600), {width: 1600, height: 1200});
    assert.deepEqual(fitWithin(800, 600, 1600), {width: 800, height: 600});
    assert.equal(kilobytes(1712 * 1024), 1712);
});

test('ECOMM-192: el comprobante comprimido es el que se guarda y se envía', () => {
    const upload = read('features/catalog/proof-upload.tsx');
    assert.match(upload, /const plan = proofFilePlan\(files\);/);
    assert.match(upload, /const result = await compressProofImage\(file\);\n\s+setProof\(draft\(\{ file: result\.dataUrl, type: "image\/jpeg"/);
    assert.match(upload, /accept="image\/png,image\/jpeg,image\/webp,application\/pdf"/);
    assert.doesNotMatch(upload, /\bmultiple\b/, 'el selector no admite varios archivos');
    assert.doesNotMatch(upload, /524288/, 'el tope vive en proof-rules.mjs');
    assert.match(upload, /void read\(e\.dataTransfer\.files\)/, 'al soltar varios archivos se avisa');
    assert.match(upload, /aria-busy=\{compressing \|\| undefined\}/);
    const compress = read('features/catalog/proof-compress.ts');
    assert.match(compress, /canvas\.toBlob\(resolve, "image\/jpeg", quality\)/);
    assert.match(compress, /context\.fillRect\(0, 0, width, height\)/, 'el fondo transparente queda blanco');
    for (const locale of ['es', 'en', 'de']) {
        const {Catalog} = JSON.parse(read(`features/catalog/messages/${locale}.json`));
        for (const key of ['proofSingleFile', 'proofPdfTooLarge', 'proofImageTooLarge', 'proofCompressError', 'proofCompressing', 'proofFileHint', 'proofCompressed']) assert.ok(Catalog[key]?.trim(), `${locale}: falta ${key}`);
        assert.doesNotMatch(Catalog.proofTypeError, /512/, `${locale}: el tope ya no aplica a las imágenes`);
    }
});
