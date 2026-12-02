import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {isNavigationSignal} from '../../src/features/checkout/navigation-signal.mjs';
import {shippingBreakdown, shippingDiscount} from '../../src/features/checkout/shipping-breakdown.mjs';
import {shipmentsToAnnounce} from '../../src/features/orders/shipment-rules.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-177: la redirección de una acción del servidor no se muestra como error', () => {
    assert.equal(isNavigationSignal({message: 'NEXT_REDIRECT', digest: 'NEXT_REDIRECT;replace;/es/account/orders/X?pago=enviado;307;'}), true);
    assert.equal(isNavigationSignal(new Error('NEXT_REDIRECT')), true);
    assert.equal(isNavigationSignal({digest: 'NEXT_HTTP_ERROR_FALLBACK;404'}), true);
    assert.equal(isNavigationSignal(new Error('El comprobante no es válido')), false);
    assert.equal(isNavigationSignal(null), false);
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    // En los dos manejadores (comprobante y PayPal) la redirección se detecta antes de mostrar el error.
    const checks = [...panel.matchAll(/if \(isNavigationSignal\(cause\)\) \{\s+playFeedback\("(success|cash)"\);\s+return;\s+\}\s+if \(handleStale\(cause\)\) return;/g)].map(match => match[1]);
    assert.deepEqual(checks, ['success', 'cash']);
    assert.match(panel, /await captureSellerPayPalOrder\([^)]*\);\s+\/\/[^\n]*\n\s+playFeedback\("cash"\);/, 'suena el cobro al capturar el pago');
});

test('ECOMM-177: el cobro de PayPal suena como una caja registradora, con el filtro abierto para la campana', async () => {
    const source = read('features/shopping/audio/synthetic.ts');
    const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
    const frequencies = [];
    const cutoffs = [];
    const original = globalThis.AudioContext;
    globalThis.AudioContext = class {
        currentTime = 0;
        destination = {};
        resume() { return Promise.resolve(); }
        createBiquadFilter() { return {type: '', frequency: {setValueAtTime: value => cutoffs.push(value)}, connect() {}}; }
        createOscillator() { return {type: 'sine', frequency: {setValueAtTime: value => frequencies.push(value)}, connect() {}, start() {}, stop() {}}; }
        createGain() { return {gain: {setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}}; }
    };
    try {
        const {synthesize} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
        synthesize('cash');
        assert.deepEqual(frequencies, [1318.51, 2093, 2637.02]);
        assert.deepEqual(cutoffs, [5200]);
    } finally {
        globalThis.AudioContext = original;
    }
    assert.match(read('features/shopping/preferences.tsx'), /playFeedback\(kind: 'click' \| 'success' \| 'error' \| 'cash'\)/);
});

const quote = {
    groups: [
        {channelId: '1', workshop: 'Wonderland', options: [{carrierId: 'c', price: 800}]},
        {channelId: '2', workshop: 'Rossy', options: [{carrierId: 'c', price: 800}]},
        {channelId: '3', workshop: 'Calzado Andino', options: [{carrierId: 's', price: 435}, {carrierId: 't', price: 600}]},
    ],
    community: {channelIds: ['1', '2'], options: [{carrierId: 'c', price: 800}]},
    selected: {community: true, choices: [{channelId: '1', carrierId: 'c'}, {channelId: '2', carrierId: 'c'}, {channelId: '3', carrierId: 's'}]},
};

test('ECOMM-177: el resumen desglosa el envío comunitario y el envío aparte', () => {
    assert.deepEqual(shippingBreakdown(quote, 1235), [
        {kind: 'community', key: 'community', workshops: ['Wonderland', 'Rossy'], price: 800},
        {kind: 'separate', key: '3', workshops: ['Calzado Andino'], price: 435},
    ]);
    assert.equal(shippingBreakdown(quote, 1500), null, 'si la suma no coincide con el envío del pedido, solo se muestra el total');
    assert.equal(shippingBreakdown({...quote, selected: null}, 1235), null);
    const single = {groups: [quote.groups[2]], community: null, selected: {community: false, choices: [{channelId: '3', carrierId: 't'}]}};
    assert.equal(shippingBreakdown(single, 600), null, 'un solo envío aparte ya es el total');
    assert.equal(shippingDiscount([{priceWithTax: 800, discountedPriceWithTax: 0}, {priceWithTax: 435, discountedPriceWithTax: 0}]), 1235);
    assert.equal(shippingDiscount([{priceWithTax: 800, discountedPriceWithTax: 800}]), 0);
    const summary = read('features/checkout/routes/order-summary.tsx');
    assert.match(summary, /data-shipping-breakdown/);
    assert.match(summary, /-discount\.amountWithTax === freeShipping/, 'la promoción de envío gratis es la que descuenta lo mismo que el envío');
    assert.match(read('features/checkout/graphql.ts'), /priceWithTax\s+discountedPriceWithTax/);
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = JSON.parse(read(`features/checkout/messages/${locale}.json`));
        for (const key of ['shippingBreakdown', 'shippingPartSeparate', 'freeShippingCovers', 'freeShippingCoversCommunity', 'freeShippingCoversBoth']) assert.ok(Checkout[key], `${locale}.${key}`);
    }
});

test('ECOMM-177: el despacho de un taller abre un modal una sola vez', () => {
    const entries = [
        {orderCode: 'A1', workshop: 'Wonderland', stage: 'SHIPPED', parentCode: 'P'},
        {orderCode: 'A2', workshop: 'Rossy', stage: 'PICKING', parentCode: 'P'},
        {orderCode: 'A3', workshop: 'Andino', stage: 'DELIVERED', parentCode: 'Q'},
    ];
    assert.deepEqual(shipmentsToAnnounce(entries, []).map(entry => entry.orderCode), ['A1']);
    assert.deepEqual(shipmentsToAnnounce(entries, ['A1']), []);
    assert.match(read('features/orders/order-progress.tsx'), /<ShippedDialog shipped=\{shipments\.shipped\} onClose=\{shipments\.close\}\/>/);
    const list = read('features/account/routes/orders/page.tsx');
    assert.match(list, /\{orders\.length > 0 && <ShipmentWatcher\/>\}/);
    assert.match(read('features/orders/shipment-notice.tsx'), /window\.setInterval\(check, SHIPMENT_POLL_MS\)/);
    for (const locale of ['es', 'en', 'de']) {
        const {OrderProgress} = JSON.parse(read(`features/orders/messages/${locale}.json`));
        for (const key of ['shippedTitle', 'shippedTitleMany', 'shippedBody', 'shippedBodyMany', 'shippedHint', 'shippedView', 'shippedOk']) assert.ok(OrderProgress[key], `${locale}.${key}`);
    }
});
