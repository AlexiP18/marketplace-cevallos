const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('dashboard y extensiones comparten el bundle y conservan la hoja de estilos personalizada', async () => {
    const { loadConfigFromFile } = await import('vite');
    const env = { command: 'build', mode: 'production' };
    const loaded = await loadConfigFromFile(env, path.resolve(__dirname, '../vite.config.mts'));
    assert.ok(loaded);
    const plugins = loaded.config.plugins.flat(Infinity);
    const dashboardRoot = path.resolve(path.dirname(require.resolve('@vendure/dashboard')), '../..');

    const nativeConfig = plugins.find(plugin => plugin.name === 'vendure:vite-config-plugin');
    const resolved = nativeConfig.config(loaded.config, env);
    assert.equal(resolved.resolve.alias['@vendure/dashboard'], path.join(dashboardRoot, 'dist/bundle/lib.js'));
    assert.ok(!plugins.some(plugin => plugin.name === 'vendure:bundle-entry'));

    const entry = plugins.find(plugin => plugin.name === 'cevallos-themed-dashboard-entry');
    assert.ok(entry);
    const source = fs.readFileSync(path.join(dashboardRoot, 'index.html'), 'utf8');
    for (const html of [source, source.replace('/src/app/main.jsx', '/dashboard/src/app/main.jsx')]) {
        const result = entry.transformIndexHtml.handler(html);
        const defaults = result.indexOf('import "/dist/bundle/dashboard.css"');
        const customized = result.indexOf('import "/src/app/styles.css"');
        const main = result.indexOf('import "/dist/bundle/main.js"');
        assert.ok(defaults >= 0 && defaults < customized && customized < main);
        assert.ok(!result.includes('src/app/main.jsx'));
    }
    const otherPage = '<html><body>Otra página</body></html>';
    assert.equal(entry.transformIndexHtml.handler(otherPage), otherPage);
});
