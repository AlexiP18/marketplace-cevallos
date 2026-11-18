const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { SharpAssetPreviewStrategy } = require('@vendure/asset-server-plugin');

test('las vistas previas se limitan a 1600 px aunque el original sea una foto de celular (ECOMM-101)', async () => {
    const config = fs.readFileSync(path.join(__dirname, '../src/vendure-config.ts'), 'utf8');
    assert.match(config, /export const PREVIEW_MAX_SIZE = 1600;/);
    assert.match(config, /previewMaxWidth: PREVIEW_MAX_SIZE,\s*previewMaxHeight: PREVIEW_MAX_SIZE,/, 'explícitos: undefined anula el límite por defecto');
    const photo = await sharp({ create: { width: 4160, height: 3120, channels: 3, background: '#A04018' } }).jpeg().toBuffer();
    // Igual que AssetServerPlugin: sin valores, el límite queda anulado; con ellos, se respeta.
    const unbounded = await sharp(await new SharpAssetPreviewStrategy({ maxWidth: undefined, maxHeight: undefined }).generatePreviewImage({}, 'image/jpeg', photo)).metadata();
    assert.equal(unbounded.width, 4160, 'comportamiento anterior: sin límite');
    const bounded = await sharp(await new SharpAssetPreviewStrategy({ maxWidth: 1600, maxHeight: 1600 }).generatePreviewImage({}, 'image/jpeg', photo)).metadata();
    assert.deepEqual([bounded.width, bounded.height], [1600, 1200]);
});
