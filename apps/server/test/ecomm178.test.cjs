const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { WarehouseNoticeService, paymentMethodPhrase } = require('../src/plugins/shipping/services/warehouse-notice.service');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-178: «Pago confirmado» dice el medio de pago', async () => {
    assert.equal(paymentMethodPhrase('paypal-taller'), 'Pagado con PayPal. ');
    assert.equal(paymentMethodPhrase('paypal'), 'Pagado con PayPal. ');
    assert.equal(paymentMethodPhrase('payphone'), 'Pagado con Payphone. ');
    assert.equal(paymentMethodPhrase('transferencia-validada'), 'Comprobante aprobado. ');
    assert.equal(paymentMethodPhrase(null), '');
    const saved = [];
    const repo = {
        query: async sql => /FROM payment/.test(sql) ? [{ method: 'paypal-taller' }] : [{ id: 11, code: 'AAA', channelId: 3, pairs: 2, total: 9000, currency: 'USD' }],
        count: async () => 0,
        save: async value => (saved.push(value), value),
    };
    await new WarehouseNoticeService({ getRepository: () => repo }).paymentConfirmed({}, 11);
    assert.equal(saved[0].kind, 'PAYMENT_CONFIRMED');
    assert.equal(saved[0].body, 'Pagado con PayPal. 2 pares listos para alistar y despachar.');
});

test('ECOMM-178: un pago confirmado que no aprobó esta pestaña abre el modal de compra', () => {
    const notice = read('src/plugins/warehouse/dashboard/pending-review-notice.tsx');
    assert.match(notice, /return MODAL_KINDS\.includes\(item\.kind\) \|\| \(item\.kind === 'PAYMENT_CONFIRMED' && !handled\(item\.orderId\)\);/);
    assert.match(notice, /const forModal = fresh\.filter\(item => opensModal\(item, wasHandled\)\);/);
    assert.doesNotMatch(notice, /toast\.success\(item\.title/, 'ya no es solo un mensaje flotante');
    assert.match(notice, /onlyPaid \? 'El pago ya está confirmado: alista los pares en Bodega › Alistamiento/);
    // El modal de entrada (al iniciar sesión) sigue siendo solo de compras por pagar y comprobantes.
    assert.match(notice, /const active = list\.filter\(item => MODAL_KINDS\.includes\(item\.kind\)\);/);
});

test('ECOMM-178: Imágenes usa modales y Cloudinary tiene «Desconectar»', () => {
    const page = read('src/plugins/media/dashboard/image-storage.tsx');
    assert.doesNotMatch(page, /window\.(confirm|alert)\(/);
    assert.match(page, /onClick=\{\(\) => setBackToSystem\(true\)\}[^>]*>Volver al sistema</);
    assert.match(page, /variant="destructive" onClick=\{\(\) => setConfirmDisconnect\(true\)\}[^>]*data-cloudinary-disconnect>Desconectar</);
    assert.match(page, /title="Primero desconecta Cloudinary"/);
    assert.match(page, /onConfirm=\{\(\) => \{ setBackToSystem\(false\); setConfirmDisconnect\(true\); \}\}/, '«Volver al sistema» lleva a desconectar');
    assert.match(page, /title="Desconectar Cloudinary"[\s\S]*variant="destructive"[\s\S]*onConfirm=\{disconnect\}/);
});

test('ECOMM-178: el dashboard prepara al arrancar las dependencias de las extensiones', async () => {
    const { loadConfigFromFile } = await import('vite');
    const env = { command: 'serve', mode: 'development' };
    const loaded = await loadConfigFromFile(env, path.resolve(__dirname, '../vite.config.mts'));
    const plugins = loaded.config.plugins.flat(Infinity);
    const resolved = plugins.find(plugin => plugin.name === 'vendure:vite-config-plugin').config(loaded.config, env);
    const include = resolved.optimizeDeps.include;
    const expected = ['fabric', 'bwip-js', 'qrcode', 'gql.tada', 'react-dom/server', '@formepdf/react', '@formepdf/core/worker', '@zxing/library'];
    for (const dep of expected) assert.ok(include.includes(dep), `${dep} en optimizeDeps.include`);
    assert.ok(include.includes('@tanstack/react-query'), 'conserva las de Vendure');
    // Están instaladas en la raíz del monorepo, desde donde las resuelve Vite (algunas son subrutas solo ESM).
    for (const dep of expected) {
        const name = dep.split('/').slice(0, dep.startsWith('@') ? 2 : 1).join('/');
        assert.ok(fs.existsSync(path.join(__dirname, '../../../node_modules', name, 'package.json')), dep);
    }
    // Cada dependencia que importan las extensiones está en la lista (o la prepara Vendure).
    const sources = ['src/plugins/labeling', 'src/plugins/warehouse/dashboard', 'src/plugins/shared/dashboard'].flatMap(dir => fs.readdirSync(path.join(__dirname, '..', dir), { recursive: true })
        .filter(file => /\.(tsx?|mts)$/.test(file)).map(file => read(path.join(dir, file))));
    for (const dep of ['fabric', 'bwip-js', 'qrcode', '@formepdf/react', '@formepdf/core/worker']) assert.ok(sources.some(source => source.includes(`'${dep}'`)), `${dep} se importa en una extensión`);
});
