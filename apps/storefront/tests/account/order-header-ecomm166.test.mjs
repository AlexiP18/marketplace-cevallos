import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orderWorkshops, shippingCost} from '../../src/features/account/order-shipping.mjs';
import {paidToAnnounce, visibleReservations} from '../../src/features/orders/reservation-clock.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-166: el envío muestra su costo aunque una promoción lo deje gratis', () => {
    // Pedido 9MABH9QSB232MHUV de desarrollo: $12,35 de envío y «Envío Gratis en Calzado sobre $50».
    assert.deepEqual(shippingCost({shippingLines: [{priceWithTax: 1235}], shippingWithTax: 0}), {list: 1235, final: 0, discount: 1235});
    assert.deepEqual(shippingCost({shippingLines: [{priceWithTax: 900}], shippingWithTax: 900}), {list: 900, final: 900, discount: 0});
    assert.deepEqual(shippingCost({shippingLines: [], shippingWithTax: 0}, [{price: 220}, {price: 575}]), {list: 795, final: 0, discount: 795}, 'sin líneas, del detalle por taller');
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.match(detail, /shipping\.final > 0 \? <Price value=\{shipping\.final\}[^?]+\? t\('headerShippingPromo'\) : t\('headerShippingFree'\)/);
    assert.match(detail, /<span><Price value=\{shipping\.list\} currencyCode=\{order\.currencyCode\}\/><\/span>/, 'el resumen suma bien con el descuento del envío');
    assert.match(detail, /-<Price value=\{Math\.abs\(discount\.amountWithTax\)\}/, 'sin doble signo menos');
    const summary = read('features/checkout/routes/order-summary.tsx');
    assert.match(summary, /const shippingTotal = \(order\.shippingLines \?\? \[\]\)\.reduce/);
    assert.match(summary, /order\.shippingLines\?\.length\s+\? <Price value=\{shippingTotal\}/, 'el checkout ya no dice «Por calcular» con envío gratis');
});

test('ECOMM-166: los talleres de la cabecera son badges que abren su página', () => {
    assert.deepEqual(orderWorkshops([{code: 'w', name: 'Wonderland', slug: 'wonderland'}, null, {code: 'w', name: 'Wonderland', slug: 'wonderland'}, {code: 'r', name: 'Rossy'}]),
        [{code: 'w', name: 'Wonderland', slug: 'wonderland'}, {code: 'r', name: 'Rossy', slug: null}]);
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.match(detail, /href=\{`\/workshops\/\$\{encodeURIComponent\(workshop\.slug\)\}`\}/);
    const header = detail.slice(detail.indexOf('data-order-header'), detail.indexOf('<dl'));
    assert.ok(header.indexOf('<OrderProgressBadge') < header.indexOf("t('placedOnAt'"), 'el título y la fecha van dentro, arriba de la fila de talleres');
    const progress = read('features/orders/order-progress.tsx');
    assert.ok(progress.indexOf('{children}') < progress.indexOf('data-progress-workshops'), 'la fila de talleres va debajo del título');
});

test('ECOMM-177: el plazo de un taller pagado desaparece al confirmarse el pago (antes, ECOMM-166, al despacharse)', () => {
    const rows = [
        {id: '1', status: 'PAID', orderState: 'Shipped'},
        {id: '2', status: 'PAID', orderState: 'PaymentSettled'},
        {id: '3', status: 'PENDING', orderState: 'ArrangingPayment'},
        {id: '4', status: 'PAID', orderState: 'Delivered'},
        {id: '5', status: 'CANCELLED', orderState: 'Cancelled'},
    ];
    assert.deepEqual(visibleReservations(rows).map(row => row.id), ['3', '5']);
    const countdown = read('features/orders/reservation-countdown.tsx');
    assert.match(countdown, /const rows = visibleReservations\(snapshot\?\.rows \?\? \[\]\);/);
    assert.match(countdown, /if \(!failed && !rows\.length\) return null;/);
    assert.deepEqual(paidToAnnounce(rows, ['2']).map(row => row.id), [], 'no se repite ni se avisa un pedido ya despachado');
    assert.deepEqual(paidToAnnounce(rows, []).map(row => row.id), ['2']);
    assert.match(countdown, /toast\.success\(t\('paidToastTitle'/, 'el pago confirmado se avisa con un mensaje');
    assert.match(read('features/orders/reservation-actions.ts'), /orderByCode\(code: \$code\) \{ marketplaceReservations \{ id orderCode expiresAt serverTime status workshop orderState \} \}/);
    const server = readFileSync(new URL('../../../server/src/plugins/marketplace/reservation.service.ts', import.meta.url), 'utf8');
    assert.match(server, /orderState: row\.order\.state \}\)\);/);
    for (const locale of ['es', 'en', 'de']) {
        const {OrderReservation} = JSON.parse(read(`features/orders/messages/${locale}.json`));
        assert.doesNotMatch(OrderReservation.paidToastBody, /comprometidos|committed|gebunden/, locale);
        assert.match(OrderReservation.paidToastTitle, /\{workshop\}/, locale);
    }
    assert.match(JSON.parse(read('features/orders/messages/es.json')).OrderReservation.paidToastBody, /separados y descontados del stock/);
});

test('ECOMM-166: «Ingresar» y el menú de la cuenta con iconos', () => {
    const login = read('site/navigation/navbar/login-button.tsx');
    assert.match(login, /isLoggedIn \? <LogOut className="size-4" aria-hidden="true"\/> : <LogIn className="size-4" aria-hidden="true"\/>/);
    const menu = read('site/navigation/navbar/navbar-user.tsx');
    assert.match(menu, /<UserRound aria-hidden="true"\/>\{t\('profile'\)\}/);
    assert.match(menu, /<Package aria-hidden="true"\/>\{t\('orders'\)\}/);
});
