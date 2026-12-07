import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cartWorkshops, paymentAvailability, paymentCode, paymentKindOf} from '../../src/features/checkout/payment-choice.mjs';
import {remainingFraction, RESERVATION_WINDOW_SECONDS} from '../../src/features/orders/reservation-clock.mjs';
import {whatsappHref} from '../../src/lib/whatsapp-link.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const wonderland = {code: 'wonderland', name: 'Wonderland', acceptsTransfer: true, acceptsWallet: false, acceptsPayPal: true};
const gusmar = {code: 'gusmar', name: 'Calzado GUSMAR', acceptsTransfer: true, acceptsWallet: true, acceptsPayPal: false};

test('ECOMM-123: un medio se puede elegir solo si lo ofrecen todos los talleres del carrito', () => {
    const workshops = cartWorkshops([{marketplaceWorkshop: wonderland}, {marketplaceWorkshop: gusmar}, {marketplaceWorkshop: wonderland}, {marketplaceWorkshop: null}]);
    assert.deepEqual(workshops.map(workshop => workshop.code), ['wonderland', 'gusmar']);
    assert.deepEqual(paymentAvailability(workshops, 'transfer'), {available: true, missing: []});
    assert.deepEqual(paymentAvailability(workshops, 'wallet'), {available: false, missing: ['Wonderland']});
    assert.deepEqual(paymentAvailability(workshops, 'paypal'), {available: false, missing: ['Calzado GUSMAR']});
    assert.equal(paymentAvailability([], 'transfer').available, false);
    assert.equal(paymentKindOf(paymentCode('wallet')), 'wallet');
    assert.equal(paymentKindOf('standard-payment'), null);
    assert.equal(paymentKindOf('workshop-cash'), null);
});

test('ECOMM-123: el paso de pago no muestra los métodos de Vendure y habla de «cada taller» solo con varios', () => {
    const step = read('features/checkout/routes/steps/payment-step.tsx');
    assert.doesNotMatch(step, /paymentMethods\.map|method\.name/, 'sin «Standard Payment» ni otros métodos de Vendure');
    // ECOMM-156: un bloque por taller; «Pago a {taller}» solo con varios.
    assert.match(step, /multiple \? t\("payBlockTitle", \{ workshop: workshop\.name \}\) : t\("payBlockTitleSingle"/);
    const review = read('features/checkout/routes/steps/review-step.tsx');
    assert.match(review, /multiple \? t\("payEachWorkshopShort", \{ count: workshops\.length \}\) : t\("payWorkshopShort"/);
    assert.match(review, /multiple \? t\("manualReserve"\) : t\("manualReserveSingle"/);
    assert.match(review, /data-shipping-detail/);
    assert.match(review, /queryKey: \["marketplace-shipping"\], queryFn: getShippingQuote/, 'transportista de cada taller (ECOMM-118)');
    assert.match(review, /data-shipping-choice/);
    assert.match(review, /multiple \? t\("paymentWindowPay"\) : t\("paymentWindowPaySingle"\)/);
    assert.match(review, /shippingDestinationLabel/);
    assert.doesNotMatch(read('features/checkout/routes/checkout-provider.tsx'), /paymentMethods\.length === 1 \? paymentMethods\[0\]\.code/);
});

test('ECOMM-123: al reservar se pasa al paso 5, «Pago», con el medio elegido y WhatsApp del taller', () => {
    const flow = read('features/checkout/routes/checkout-flow.tsx');
    assert.match(flow, /\['shipping', 'delivery', 'payment', 'review', 'pay'\]/);
    assert.match(flow, /<ManualPaymentPanel jobId=\{jobId\} kind=\{paymentKind\} kinds=\{workshopPaymentKinds\} onReservationLost=\{handleReservationLost\} \/>/);
    assert.match(flow, /localStorage\.setItem\(reservationKey\(orderCode\), JSON\.stringify\(job\)\)/, 'se retoma al volver de otra sección o pestaña');
    assert.match(flow, /order\.state === 'ArrangingPayment' \? \{jobId: ACTIVE_ORDER_JOB, kind: null\}/);
    const actions = read('features/checkout/routes/actions.ts');
    assert.match(actions, /if \(id === ACTIVE_ORDER_JOB\) return undefined;/, 'sin el trabajo, el pedido activo');
    assert.match(actions, /try \{ error = await waitForCheckoutPreparation\(id\); \} catch \(cause\) \{ error = /, 'el error lanzado por un trabajo de otra sesión también cae al pedido activo');
    assert.match(actions, /return error && await hasLiveReservation\(\) \? undefined : error;/, 'un trabajo de otra sesión no bloquea un pedido aún reservado');
    assert.match(actions, /expiresAt = pendingDeadline \?\? expiresAt;/, 'el plazo vigente de la reserva, también si el taller lo extendió');
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /const options = kind && offered\.includes\(kind\) \? \[kind\] : offered;/);
    assert.match(panel, /<WhatsappPayLink href=\{whatsapp\}/);
    const link = read('features/checkout/whatsapp-pay-link.tsx');
    // ECOMM-194: el enlace se arma con el constructor común; en producción sigue siendo wa.me con el mensaje codificado.
    assert.match(link, /return whatsappHref\(number, message\);/);
    assert.equal(whatsappHref('593962646958', 'Pago del pedido F59EW3K7', ''), 'https://wa.me/593962646958?text=Pago%20del%20pedido%20F59EW3K7');
    assert.match(link, /bg-\[#0E6F3A\]/);
});

test('ECOMM-123: el contador sigue en toda la tienda y se minimiza a un círculo con el tiempo en su borde', () => {
    const timer = read('features/orders/reservation-countdown.tsx');
    assert.match(timer, /export function GlobalReservationTimer\(\)/);
    assert.match(timer, /const key = activeOrder \? 'active' : `code:\$\{orderCode\}`;/, 'el checkout y el global comparten la lectura');
    assert.match(timer, /strokeDashoffset=\{circumference \* \(1 - remainingFraction\(seconds\)\)\}/);
    assert.match(timer, /localStorage\.setItem\(MINIMIZED_KEY/);
    assert.match(timer, /payHref=\{inCheckout \? undefined : '\/checkout'\}/);
    assert.equal(remainingFraction(RESERVATION_WINDOW_SECONDS), 1);
    assert.equal(remainingFraction(RESERVATION_WINDOW_SECONDS / 2), 0.5);
    assert.equal(remainingFraction(-5), 0);
});
