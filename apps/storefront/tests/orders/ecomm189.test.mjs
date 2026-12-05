import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {approvalsToAnnounce, paymentsConfirmed} from '../../src/features/orders/payment-rules.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));

test('ECOMM-189: el modal de pago aprobado avisa una vez cada pedido de taller aprobado y sin despachar', () => {
    const at = '2026-12-05T15:00:00Z';
    const entries = [
        {orderCode: 'A', stage: 'PAYMENT_APPROVED', approvedAt: at},
        {orderCode: 'B', stage: 'PICKING', approvedAt: at},
        {orderCode: 'C', stage: 'SHIPPED', approvedAt: at},
        {orderCode: 'D', stage: 'PAYMENT_APPROVED', approvedAt: null},
        {orderCode: 'E', stage: 'PAYMENT_REVIEW', approvedAt: null},
    ];
    assert.deepEqual(approvalsToAnnounce(entries, []).map(entry => entry.orderCode), ['A', 'B'], 'el despacho tiene su aviso y PayPal no pasa por la revisión');
    assert.deepEqual(approvalsToAnnounce(entries, ['A']).map(entry => entry.orderCode), ['B'], 'una vez por navegador');
    const badge = read('features/orders/order-progress.tsx');
    assert.match(badge, /const approvals = usePaymentApprovedNotice\(entries\);/);
    assert.match(badge, /\{!shipments\.shipped\.length && <PaymentApprovedDialog approved=\{approvals\.approved\} onClose=\{approvals\.close\}\/>\}/, 'no se abren dos modales a la vez');
    assert.match(read('features/orders/shipment-notice.tsx'), /<PaymentApprovedDialog approved=\{approvals\.approved\} onClose=\{approvals\.close\} showOrderLink\/>/, 'también en «Mis pedidos»');
    assert.match(read('features/orders/progress-actions.ts'), /items \{ code marketplaceProgress \{ workshops \{ orderCode workshop stage approvedAt \} \} \}/);
});

test('ECOMM-189: «Todos los pagos fueron confirmados» con aviso flotante arriba a la derecha, una vez por pedido', () => {
    const workshops = [{stage: 'PAYMENT_APPROVED'}, {stage: 'CANCELLED'}];
    assert.equal(paymentsConfirmed({stage: 'PAYMENT_APPROVED', workshops}), true);
    assert.equal(paymentsConfirmed({stage: 'PICKING', workshops}), true);
    assert.equal(paymentsConfirmed({stage: 'PAYMENT_REVIEW', workshops}), false, 'un taller todavía revisa');
    assert.equal(paymentsConfirmed({stage: 'SHIPPED', workshops}), false, 'despachado ya tiene su propio aviso');
    assert.equal(paymentsConfirmed({stage: 'PAYMENT_APPROVED', workshops: []}), false);
    assert.equal(paymentsConfirmed(null), false);
    const notice = read('features/orders/payment-notice.tsx');
    assert.match(notice, /toast\.success\(t\('confirmedTitle'\), \{description: t\('confirmedToast'\), position: 'top-right', duration: 8000\}\);/);
    assert.match(notice, /if \(announced\.includes\(orderCode\)\) return;/);
    assert.equal(json('features/orders/messages/es.json').OrderProgress.confirmedTitle, 'Todos los pagos fueron confirmados');
    assert.equal(json('features/checkout/messages/es.json').Checkout.orderPaidTitle, 'Todos los pagos fueron confirmados');
    assert.match(read('features/account/routes/orders/[code]/order-detail.tsx'), /\{!awaitingPayment && <PaymentsConfirmed orderCode=\{order\.code\} progress=\{extras\?\.marketplaceProgress \?\? null\}\/>\}/);
});

test('ECOMM-189: la fecha de la cabecera del pedido va en una sola fila y cada taller tiene su WhatsApp', () => {
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.match(detail, /<p className="flex items-center gap-1\.5 text-sm text-muted-foreground sm:whitespace-nowrap" data-order-date>/);
    assert.match(detail, /whatsappPayHref\(workshopWhatsapp\.get\(group\.workshop\.code\), t\('workshopWhatsappMessage', \{workshop: group\.workshop\.name, code: order\.code\}\)\)/);
    assert.match(read('features/account/graphql.ts'), /marketplaceWorkshopWhatsapp \{ code whatsapp \}/);
    assert.equal(json('features/account/messages/es.json').Account.workshopWhatsapp, 'Escribir a {workshop} por WhatsApp');
});

test('ECOMM-189: el carrito lateral tiene cabecera y pie fijos, y cambia o quita cada par', () => {
    const drawer = read('features/catalog/cart-drawer.tsx');
    assert.match(drawer, /<SheetContent className="flex flex-col gap-0 overflow-hidden/);
    assert.match(drawer, /<SheetHeader className="shrink-0 border-b pe-14">/);
    assert.match(drawer, /<div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">/, 'solo los pares se desplazan');
    assert.match(drawer, /<div className="shrink-0 space-y-3 border-t bg-background p-5">[\s\S]*\{t\("checkout"\)\}/, 'el pie lleva el total y «Completar datos y reservar»');
    assert.match(drawer, /change\("less", line\.quantity - 1\)/);
    assert.match(drawer, /change\("more", line\.quantity \+ 1\)/);
    assert.match(drawer, /change\("remove", 0\)/);
    const actions = read('features/catalog/actions.ts');
    assert.match(actions, /export async function changeCatalogCartLine\(/);
    assert.match(actions, /quantity === 0\) \{\s+const r = await mutate\(RemoveFromCartMutation/);
});

test('ECOMM-189: con el enlace vencido o en «Revisa tu correo» se pide otro enlace', () => {
    assert.match(read('features/authentication/routes/verify/verify-result.tsx'), /<ResendVerification\/>/);
    assert.match(read('features/authentication/routes/verify-pending/page.tsx'), /<ResendVerification\/>/);
    const action = read('features/authentication/routes/verify/resend-actions.ts');
    assert.match(action, /await mutate\(RefreshCustomerVerificationMutation, \{emailAddress: email\}\);\s+return \{sent: true\};/, 'la misma respuesta exista o no la cuenta');
    const verify = json('features/authentication/messages/es.json').Verify;
    assert.match(verify.resend.help, /15 minutos/);
    assert.match(verify.pending.message, /15 minutos/);
});
