const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), transpileOnly: true });
const sharp = require('sharp');
const { assertRasterImage, RASTER_MIME_TYPES } = require('../src/plugins/media/raster-image');
const { assetSecurityHeaders } = require('../src/plugins/security/asset-headers');

const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');

test('S2: solo se guardan imágenes raster, aunque un SVG diga ser PNG', async () => {
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#c00' } }).png().toBuffer();
    await assert.doesNotReject(assertRasterImage('source/a/zapato.png', png));
    await assert.rejects(assertRasterImage('source/a/logo.svg', svg), /Solo se aceptan imágenes/);
    await assert.rejects(assertRasterImage('source/a/logo.png', svg), /no es una imagen/, 'contenido SVG con extensión .png');
    await assert.rejects(assertRasterImage('source/a/pagina.html', Buffer.from('<html><script></script></html>')), /Solo se aceptan imágenes/);
    assert.ok(!RASTER_MIME_TYPES.includes('image/svg+xml'));
    assert.match(fs.readFileSync(path.join(__dirname, '../src/vendure-config.ts'), 'utf8'), /assetOptions: \{ permittedFileTypes: RASTER_MIME_TYPES \}/);
    assert.match(fs.readFileSync(path.join(__dirname, '../src/plugins/media/asset-storage.ts'), 'utf8'), /await assertRasterImage\(fileName, data\);/);
});

test('S2: /assets no deja ejecutar scripts y entrega como descarga lo que no es imagen raster', () => {
    const run = url => {
        const headers = {};
        let nextCalled = false;
        assetSecurityHeaders({ originalUrl: url }, { setHeader: (name, value) => { headers[name] = value; } }, () => { nextCalled = true; });
        assert.ok(nextCalled);
        return headers;
    };
    const image = run('/assets/preview/ab/zapato__preview.jpg?w=400');
    assert.equal(image['X-Content-Type-Options'], 'nosniff');
    assert.match(image['Content-Security-Policy'], /default-src 'none'.*sandbox/);
    assert.equal(image['Content-Disposition'], undefined, 'las imágenes se muestran en la página');
    assert.equal(run('/assets/source/ab/logo.svg')['Content-Disposition'], 'attachment');
    assert.equal(run('/assets/source/ab/archivo.html')['Content-Disposition'], 'attachment');
    assert.match(fs.readFileSync(path.join(__dirname, '../src/plugins/security/security.plugin.ts'), 'utf8'), /config\.apiOptions\.middleware\.unshift\(\{ route: 'assets', handler: assetSecurityHeaders \}\)/);
});
