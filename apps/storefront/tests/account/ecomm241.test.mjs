import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {buyerNotices} from '../../src/features/account/buyer-notices.mjs';
import {shipmentsToAnnounce, uniqueByOrderCode} from '../../src/features/orders/shipment-rules.mjs';
import {approvalsToAnnounce} from '../../src/features/orders/payment-rules.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-17T12:00:00Z');
const order = (code, workshops) => ({code, updatedAt: '2026-12-16T10:00:00Z', marketplaceProgress: {stage: 'SHIPPED', workshops}});

test('ECOMM-241: el pedido del comprador y los de sus talleres dan un solo aviso por taller', () => {
    // Lo que devolvía la API sin el filtro de tipo: el pedido del comprador y, además, cada pedido de taller.
    const workshops = [{orderCode: 'S1', workshop: 'Wonderland', stage: 'SHIPPED'}, {orderCode: 'S2', workshop: 'Rossy', stage: 'SHIPPED'}];
    const notices = buyerNotices([order('P1', workshops), order('S1', [workshops[0]]), order('S2', [workshops[1]])], [], NOW);
    assert.deepEqual(notices.map(item => item.id), ['S1:SHIPPED', 'S2:SHIPPED']);
    assert.equal(notices[0].parentCode, 'P1', 'se queda el primero, que enlaza al pedido del comprador');
});

test('ECOMM-241: los avisos de despacho y de pago no repiten un pedido de taller', () => {
    const entries = [
        {orderCode: 'S1', workshop: 'Wonderland', stage: 'SHIPPED', parentCode: 'P1'},
        {orderCode: 'S1', workshop: 'Wonderland', stage: 'SHIPPED', parentCode: 'S1'},
        {orderCode: 'S2', workshop: 'Rossy', stage: 'PAYMENT_APPROVED', approvedAt: '2026-12-16T09:00:00Z', parentCode: 'P1'},
        {orderCode: 'S2', workshop: 'Rossy', stage: 'PAYMENT_APPROVED', approvedAt: '2026-12-16T09:00:00Z', parentCode: 'S2'},
    ];
    assert.deepEqual(uniqueByOrderCode(entries).map(item => item.parentCode), ['P1', 'P1']);
    assert.deepEqual(shipmentsToAnnounce(entries, []).map(item => item.orderCode), ['S1']);
    assert.deepEqual(approvalsToAnnounce(entries, []).map(item => item.orderCode), ['S2']);
});

test('ECOMM-241: las consultas de avisos piden solo los pedidos del comprador', () => {
    for (const file of ['features/account/buyer-notices-actions.ts', 'features/orders/progress-actions.ts']) {
        assert.match(read(file), /filter: \{state: \{notEq: "AddingItems"\}, type: \{notEq: "Seller"\}\}/, file);
    }
    assert.match(read('features/orders/progress-actions.ts'), /return uniqueByOrderCode\(entries\);/);
});

test('ECOMM-241: al agregar al carrito con éxito se limpian las características sin perder el foco', () => {
    const info = read('features/products/components/product-info.tsx');
    const success = info.slice(info.indexOf("toast.success(t('addedToCartMessage')"), info.indexOf('setTimeout(() => setIsAdded(false), 2000);'));
    assert.match(success, /clearSelection\('replace'\);/, 'solo en el éxito completo');
    assert.match(success, /if \(hadFocus\) window\.requestAnimationFrame\(\(\) => optionsRef\.current\?\.focus\(\)\);/);
    assert.match(info, /if \(!selectedVariant \|\| isPending\) return;\n\s+\/\/ ECOMM-241[^\n]*\n\s+const hadFocus = document\.activeElement === addButtonRef\.current;/, 'el foco se mira antes de esperar la respuesta');
    assert.match(info, /disabled=\{!canAddToCart && !isPending\}\n\s+aria-busy=\{isPending \|\| undefined\}/, 'cargar no es deshabilitar');
    const limited = info.slice(info.indexOf('if (result.success && result.limited)'), info.indexOf('if (result.success) {'));
    assert.doesNotMatch(limited, /clearSelection/, 'con menos pares de los pedidos, la selección se queda para revisarla');
    assert.match(info, /router\[mode\]\(query \? `\$\{pathname\}\?\$\{query\}` : pathname, \{scroll: false\}\);/);
    assert.match(info, /onClick=\{\(\) => clearSelection\(\)\}/, 'el botón «Limpiar selección» no pasa el evento como modo');
    assert.match(info, /<div ref=\{optionsRef\} tabIndex=\{-1\} aria-label=\{t\('optionsRegion'\)\} data-product-options/);
    for (const locale of ['es', 'en', 'de']) assert.ok(JSON.parse(read(`features/products/messages/${locale}.json`)).Product.optionsRegion, locale);
});
