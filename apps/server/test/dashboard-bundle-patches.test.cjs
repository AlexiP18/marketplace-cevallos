const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { ASSET_ACCEPT, ASSET_TYPES_HINT, DASHBOARD_BUNDLE_PATCHES, isDashboardBundleChunk, patchDashboardBundle } = require('../src/plugins/shared/dashboard/bundle-patches');

const chunksDir = path.join(path.resolve(path.dirname(require.resolve('@vendure/dashboard')), '../..'), 'dist/bundle/chunks');

test('ECOMM-135: los ajustes encuentran su código en el bundle instalado de Vendure', () => {
    const applied = new Set();
    let patched = '';
    for (const file of fs.readdirSync(chunksDir).filter(name => name.endsWith('.js'))) {
        const full = path.join(chunksDir, file);
        assert.ok(isDashboardBundleChunk(full));
        const result = patchDashboardBundle(fs.readFileSync(full, 'utf8'));
        result.applied.forEach(id => applied.add(id));
        if (result.applied.length) patched += result.code;
    }
    assert.deepEqual([...applied].sort(), DASHBOARD_BUNDLE_PATCHES.map(patch => patch.id).sort());
    assert.ok(patched.includes(`fileInput.accept = ${JSON.stringify(ASSET_ACCEPT)}`));
    assert.match(patched, /useDropzone\(\{ onDrop, noClick: true, accept: \{"image\/jpeg":\[".jpg",".jpeg"\]/);
    assert.ok(patched.includes(JSON.stringify(ASSET_TYPES_HINT)));
    assert.match(patched, /displayLanguage: "es",\n  displayLocale: "EC",\n  contentLanguage: "es",/);
});

test('ECOMM-135: el selector acepta solo imágenes raster y avisa que no hay SVG', () => {
    assert.doesNotMatch(ASSET_ACCEPT, /svg/i);
    for (const type of ['image/jpeg', 'image/png', 'image/webp', '.jpg', '.avif']) assert.ok(ASSET_ACCEPT.split(',').includes(type));
    assert.match(ASSET_TYPES_HINT, /JPG, PNG, WebP, GIF o AVIF/);
    assert.match(ASSET_TYPES_HINT, /SVG/);
    assert.deepEqual(patchDashboardBundle('const x = 1;'), { code: 'const x = 1;', applied: [] });
});

test('ECOMM-135: la compilación falla si falta un ajuste, y la migración pasa a español a quien tenía inglés', () => {
    const vite = fs.readFileSync(path.join(__dirname, '../vite.config.mts'), 'utf8');
    assert.match(vite, /name: 'cevallos-dashboard-bundle-patches'/);
    assert.match(vite, /Revisar los ajustes del bundle de Vendure/);
    const migration = fs.readFileSync(path.join(__dirname, '../src/migrations/1791778900000-dashboard-spanish-default.ts'), 'utf8');
    assert.match(migration, /WHERE key = 'vendure\.dashboard\.userSettings' AND value->>'displayLanguage' = 'en'/);
    assert.match(migration, /"displayLanguage":"es","displayLocale":"EC","contentLanguage":"es"/);
});
