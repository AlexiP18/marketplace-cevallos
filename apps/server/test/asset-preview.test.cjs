const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { getConfigurationFunction } = require('@vendure/core');
const { AssetServerPlugin, SharpAssetPreviewStrategy } = require('@vendure/asset-server-plugin');

const phonePhoto = () => sharp({ create: { width: 4160, height: 3120, channels: 3, background: '#A04018' } }).jpeg().toBuffer();

test('la configuración real limita las vistas previas a 1600 px aunque el original sea una foto de celular (ECOMM-101)', async () => {
    const { PREVIEW_MAX_SIZE } = require('../src/vendure-config');
    assert.equal(PREVIEW_MAX_SIZE, 1600);
    assert.deepEqual([AssetServerPlugin.options.previewMaxWidth, AssetServerPlugin.options.previewMaxHeight], [1600, 1600], 'opciones con las que se inicializa el plugin');

    // Se ejecuta la configuración del propio AssetServerPlugin: es la que crea la estrategia de vistas previas.
    const configure = getConfigurationFunction(AssetServerPlugin);
    const configured = await configure({ assetOptions: {} });
    const preview = await configured.assetOptions.assetPreviewStrategy.generatePreviewImage({}, 'image/jpeg', await phonePhoto());
    const { width, height } = await sharp(preview).metadata();
    assert.deepEqual([width, height], [1600, 1200]);
});

test('sin límites explícitos, el plugin anula el de 1600 px de SharpAssetPreviewStrategy (causa del defecto)', async () => {
    const unbounded = await new SharpAssetPreviewStrategy({ maxWidth: undefined, maxHeight: undefined }).generatePreviewImage({}, 'image/jpeg', await phonePhoto());
    assert.equal((await sharp(unbounded).metadata()).width, 4160);
});
