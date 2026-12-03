const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
    ? files(path.join(dir, entry.name))
    : /\.(tsx?|mjs|js)$/.test(entry.name) ? [path.join(dir, entry.name)] : []);
const plugin = file => fs.readFileSync(path.join(root, 'server/src/plugins', file), 'utf8');

test('ECOMM-181: ni el dashboard ni la tienda usan alertas del navegador', () => {
    const native = /\b(?:window|globalThis)\.(?:alert|confirm|prompt)\(/;
    const found = ['server/src', 'storefront/src'].flatMap(dir => files(path.join(root, dir))).filter(file => native.test(fs.readFileSync(file, 'utf8')));
    assert.deepEqual(found.map(file => path.relative(root, file)), []);
});

test('ECOMM-181: PayPal, tabla de tallas y variantes confirman en un modal destructivo antes de ejecutar', () => {
    for (const [file, open, run] of [
        ['multivendor/dashboard/digital-wallets.tsx', 'setConfirmDisconnect(true)', 'onConfirm={disconnect}'],
        ['multivendor/dashboard/size-chart.tsx', 'setConfirmReset(true)', 'onConfirm={reset}'],
        ['footwear-catalog/dashboard/components/editable-variant-matrix.tsx', 'setConfirmDelete(true)', 'onConfirm={removeSelected}'],
    ]) {
        const source = plugin(file);
        const dialog = source.slice(source.indexOf('<ConfirmDialog'));
        assert.ok(source.includes(`onClick={() => ${open}}`), `${file}: el botón solo abre el modal`);
        assert.ok(dialog.includes(run) && dialog.includes('variant="destructive"') && /busy=\{(busy|deleting)\}/.test(dialog), file);
    }
});
