const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
require('reflect-metadata');
const { AccountRegistrationEvent, AccountVerifiedEvent, HistoryEntryEvent, IdentifierChangeRequestEvent, NativeAuthenticationMethod, OrderStateTransitionEvent, PasswordResetEvent, RequestContext, User } = require('@vendure/core');
const format = require('../src/plugins/notifications/email-format');
const content = require('../src/plugins/notifications/email-content');
const handlers = require('../src/plugins/notifications/email-handlers');
const { RgeEmailGenerator } = require('../src/plugins/notifications/rge-email-generator');
const { NotificationDataService } = require('../src/plugins/notifications/services/notification-data.service');
const { MarketplaceOrderReservedEvent } = require('../src/plugins/marketplace/events/order-reserved.event');
const { PaymentProofSubmittedEvent } = require('../src/plugins/warehouse/events/payment-proof-submitted.event');
const { RESERVATION_EXPIRED_REASON, AGGREGATE_CANCELLED_REASON } = require('../src/plugins/marketplace/order-cancellation');
const { PAYPAL_HANDLER_CODE } = require('../src/plugins/payments/paypal/paypal.handler');
const { SELLER_PAYPAL_METHOD } = require('../src/plugins/marketplace/seller-paypal.service');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const templatesDir = path.join(root, 'static/email/templates');
const template = type => fs.readFileSync(path.join(templatesDir, type, 'body.hbs'), 'utf8');
const globals = format.emailGlobals({ fromAddress: '"CalzArte" <no-reply@calzarte.test>', storefrontUrl: 'https://tienda.calzarte.test/', dashboardUrl: 'https://tienda.calzarte.test/dashboard' });
const links = format.emailLinks(globals);
const generator = new RgeEmailGenerator();
const render = (type, vars) => generator.generate(globals.fromAddress, handlerOf(type).defaultSubject, template(type), { ...globals, ...vars });
const handlerOf = type => handlers.calzarteEmailHandlers.find(handler => handler.type === type);

test('convierte los marcadores de RGE Studio en Handlebars y falla si queda alguno (ECOMM-87)', () => {
    const html = '<a href="https://calzarte.invalid/var/actionUrl">{{actionUrl}}</a><table><tbody>\n<tr>\n<td style="x">[[each lines]]{{name}}</td>\n<td>{{quantity}}</td>\n</tr>\n<tr><td>Total</td><td>{{total}}</td></tr></tbody></table>';
    const prepared = format.prepareRgeTemplate(html);
    assert.equal(prepared, '<a href="{{actionUrl}}">{{actionUrl}}</a><table><tbody>\n{{#each lines}}<tr>\n<td style="x">{{name}}</td>\n<td>{{quantity}}</td>\n</tr>{{/each}}\n<tr><td>Total</td><td>{{total}}</td></tr></tbody></table>');
    assert.throws(() => format.prepareRgeTemplate('<p>[[each lines]] fuera de una fila</p>'), /marcadores sin convertir/);
    assert.throws(() => format.prepareRgeTemplate('<img src="https://calzarte.invalid/logo.png">'), /marcadores sin convertir/);
});

test('cada manejador tiene su plantilla de RGE y el asunto coincide con el título del correo', () => {
    const types = handlers.calzarteEmailHandlers.map(handler => handler.type);
    assert.equal(new Set(types).size, 21, 'ECOMM-141 agrega «dispatch-documents», ECOMM-152 «seller-blocked» y ECOMM-164 «payment-proof-retry»');
    assert.deepEqual(fs.readdirSync(templatesDir).filter(name => !name.includes('.')).sort(), [...types].sort(), 'sin plantillas huérfanas (MJML de Vendure eliminado)');
    for (const type of types) {
        const html = template(type);
        assert.match(html, /^<!DOCTYPE html>/, type);
        assert.doesNotMatch(html, /<mj-|{{> /, `${type} no usa MJML ni parciales`);
        const title = html.match(/<title>([^<]*)<\/title>/)[1];
        assert.equal(handlerOf(type).defaultSubject.replace(/{{ (\w+) }}/g, '{{$1}}'), title, type);
        assert.equal(handlerOf(type).from, '{{ fromAddress }}');
        assert.match(html, /https:\/\/calzarte\.invalid\/var\/helpUrl/, `${type} enlaza a Ayuda y soporte`);
        // ECOMM-97: logo de la tienda en el encabezado (con enlace y texto alternativo) e isotipo en el pie.
        assert.match(html, /<a href="https:\/\/calzarte\.invalid\/var\/storefrontUrl"[^>]*><img src="https:\/\/calzarte\.invalid\/var\/emailLogoUrl"[^>]* width="200" height="76" alt="CalzArte"/, `${type} muestra el logo`);
        assert.match(html, /<img src="https:\/\/calzarte\.invalid\/var\/emailIconUrl"[^>]* alt="CalzArte">/, `${type} muestra el isotipo`);
        assert.doesNotMatch(html, />CalzArte<\/h1>|GAD CEVALLOS HUB · /, `${type} ya no repite la marca como texto`);
        assert.ok(html.indexOf('emailIconUrl') < html.indexOf('¿Necesitas ayuda?'), `${type}: el isotipo va sobre la ayuda`);
    }
});

test('los logos son PNG publicados por la tienda (los clientes de correo no muestran SVG)', () => {
    assert.equal(globals.emailLogoUrl, 'https://tienda.calzarte.test/brand/email/calzarte-header.png');
    assert.equal(globals.emailIconUrl, 'https://tienda.calzarte.test/brand/email/calzarte-icon.png');
    const brand = path.join(__dirname, '../../storefront/public/brand/email');
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    for (const [file, width, height] of [['calzarte-header.png', 400, 152], ['calzarte-icon.png', 83, 96]]) {
        const data = fs.readFileSync(path.join(brand, file));
        assert.ok(data.subarray(0, 4).equals(png), `${file} es PNG`);
        assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [width, height], `${file} a doble resolución`);
        assert.ok(data.length < 20_000, `${file} pesa menos de 20 KB`);
    }
});

const SAMPLES = {
    'email-verification': { customerName: 'María', actionUrl: links.verify('tok-1') },
    'account-welcome': { customerName: 'María', email: 'maria@calzarte.test', actionUrl: links.catalog },
    'password-reset': { customerName: 'María', actionUrl: links.resetPassword('tok-2') },
    'password-changed': { customerName: 'María', changedAt: '16 de noviembre de 2026', actionUrl: links.forgotPassword },
    'administrator-password-reset': { administratorName: 'Ana', email: 'ana@taller.test', actionUrl: links.dashboardResetPassword('tok-admin') },
    'email-address-change': { newEmail: 'nuevo@calzarte.test', actionUrl: links.changeEmail('tok-3') },
    'order-placed': { customerName: 'María', orderCode: 'AGG-1', deadline: '16 de noviembre', workshops: [{ name: 'Nike Cevallos', pairs: 2, amount: '$80,00' }, { name: 'Taller Dos', pairs: 1, amount: '$40,00' }], totalPairs: 3, total: '$120,00', actionUrl: links.checkout },
    'payment-receipt': { customerName: 'María', workshop: 'Nike Cevallos', orderCode: 'AGG-1', paidAt: 'hoy', paymentMethod: 'PayPal', reference: 'CAP-9', lines: [{ name: 'Zapatilla 38', quantity: 1, lineTotal: '$40,00' }, { name: 'Zapatilla 39', quantity: 1, lineTotal: '$40,00' }], subtotal: '$80,00', shipping: '$0,00', total: '$80,00', totalPairs: 2, actionUrl: links.order('AGG-1') },
    'order-shipped': { customerName: 'María', workshop: 'Nike Cevallos', orderCode: 'AGG-1', carrier: 'Servientrega', trackingCode: 'SV-1', address: 'Av. 1, Cevallos', lines: [{ name: 'Zapatilla 38', quantity: 1 }], actionUrl: links.order('AGG-1') },
    'order-cancelled': { customerName: 'María', workshop: 'Nike Cevallos', orderCode: 'AGG-1', reason: 'El monto no coincide', actionUrl: links.catalog },
    'seller-proof-review': { workshop: 'Nike Cevallos', customer: 'María Sánchez', orderCode: 'CH-1', amount: '$80,00', institution: 'Banco Pichincha', reference: 'REF-1', deadline: 'hoy', actionUrl: links.dispatch },
    'seller-registration-received': { workshop: 'Taller Uno', adminName: 'Ana', email: 'ana@taller.test', ruc: '1710034065001', paymentMethods: 'Transferencia bancaria · DeUna', actionUrl: links.help },
    'seller-registration-admin': { workshop: 'Taller Uno', responsible: 'Ana Pérez', email: 'ana@taller.test', phone: '096 264 6958', ruc: '1710034065001', paymentMethods: 'Transferencia bancaria · DeUna', actionUrl: links.sellerReview(4) },
    'seller-approved': { workshop: 'Taller Uno', adminName: 'Ana', email: 'ana@taller.test', storefrontPage: links.workshop('taller-uno'), actionUrl: links.dashboardLogin },
    'seller-rejected': { workshop: 'Taller Uno', adminName: 'Ana', reason: 'El RUC no coincide', actionUrl: links.help },
    'reservation-extended': { customerName: 'María', workshop: 'Wonderland', orderCode: 'AGG-1', deadline: '26 de noviembre de 2026, 18:00', reason: 'Pago por transferencia confirmado por teléfono', actionUrl: links.checkout },
    'payment-proof-retry': { customerName: 'María', workshop: 'Wonderland', orderCode: 'AGG-1', deadline: '26 de noviembre de 2026, 18:00', reason: 'La referencia no coincide con la transferencia', actionUrl: links.order('AGG-1') },
    'seller-suspended': { workshop: 'Taller Uno', adminName: 'Ana', reason: 'Incumplimiento de normas', actionUrl: links.help },
    'seller-blocked': { workshop: 'Taller Uno', adminName: 'Ana', reason: 'Tu taller acumuló 3 strikes y perdió el acceso al panel.', actionUrl: links.help },
    'seller-new-sale': { workshop: 'Nike Cevallos', orderCode: 'CH-1', customer: 'María Sánchez', total: '$80,00', paymentMethod: 'PayPal', lines: [{ sku: 'NK-38', name: 'Zapatilla 38', quantity: 1 }, { sku: 'NK-39', name: 'Zapatilla 39', quantity: 1 }], totalPairs: 2, address: 'Av. 1, Cevallos', shippingMethod: 'Servientrega', actionUrl: links.dispatch },
};

test('todas las plantillas se rellenan sin marcadores pendientes y repiten las filas de cada lista', () => {
    for (const [type, vars] of Object.entries(SAMPLES)) {
        const { body, subject, from } = render(type, vars);
        assert.equal(from, '"CalzArte" <no-reply@calzarte.test>', 'el remitente no se escapa');
        assert.doesNotMatch(`${subject}${body}`, /{{|}}|calzarte\.invalid|\[\[each/, type);
        assert.ok(body.includes(`href="${vars.actionUrl.replace(/=/g, '&#x3D;')}"`), `${type}: botón con su enlace`);
        assert.ok(body.includes('href="https://tienda.calzarte.test/es/help"'), `${type}: pie con Ayuda y soporte`);
        for (const list of ['workshops', 'lines']) {
            for (const item of vars[list] ?? []) assert.ok(body.includes(`>${item.name}</td>`), `${type}: fila de ${item.name}`);
        }
    }
    assert.equal(render('order-placed', SAMPLES['order-placed']).subject, 'Recibimos tu pedido AGG-1');
    assert.equal(render('order-cancelled', { ...SAMPLES['order-cancelled'], workshop: 'Pérez & Hijos' }).subject, 'Se canceló tu pedido AGG-1 de Pérez & Hijos', 'el asunto es texto plano');
    const hostile = render('order-cancelled', { ...SAMPLES['order-cancelled'], reason: '<img src=x onerror=alert(1)>' }).body;
    assert.ok(hostile.includes('&lt;img src&#x3D;x onerror&#x3D;alert(1)&gt;') && !hostile.includes('<img src=x'), 'el motivo escrito por el taller se escapa');
    const receipt = render('payment-receipt', SAMPLES['payment-receipt']).body;
    assert.equal((receipt.match(/>Zapatilla 3[89]<\/td>/g) || []).length, 2);
    assert.match(receipt, /Subtotal[\s\S]*Envío[\s\S]*Total pagado/);
});

test('formato en español de Ecuador y enlaces a la tienda y al dashboard', () => {
    assert.equal(format.formatMoney(14300, 'USD'), '$143,00');
    assert.equal(format.formatDateTime('2026-11-16T22:30:00Z'), '16 de noviembre de 2026 a las 17:30', 'hora de Ecuador (UTC-5), 24 horas: sin «p. m.» antes de un punto');
    assert.equal(globals.storefrontUrl, 'https://tienda.calzarte.test', 'sin barra final');
    assert.equal(links.verify('a b'), 'https://tienda.calzarte.test/es/verify?token=a%20b');
    assert.equal(links.changeEmail('t'), 'https://tienda.calzarte.test/es/account/verify-email?token=t');
    assert.equal(links.order('AGG 1'), 'https://tienda.calzarte.test/es/account/orders/AGG%201');
    assert.equal(links.dispatch, 'https://tienda.calzarte.test/dashboard/warehouse/dispatch');
    assert.equal(format.paymentMethodLabel(PAYPAL_HANDLER_CODE), 'PayPal');
    assert.equal(format.paymentMethodLabel(SELLER_PAYPAL_METHOD), 'PayPal');
    assert.equal(format.paymentMethodLabel('transferencia-validada', { institution: ' Banco Pichincha ' }), 'Transferencia o billetera digital · Banco Pichincha');
    assert.equal(format.cancellationReason(RESERVATION_EXPIRED_REASON), 'La reserva venció antes de que se confirmara el pago.');
    assert.equal(format.cancellationReason(AGGREGATE_CANCELLED_REASON), 'Se canceló el pedido completo.');
    assert.equal(format.cancellationReason('  '), 'El taller canceló esta parte del pedido.');
    assert.equal(format.formatAddress({ streetLine1: 'Av. 1', city: 'Cevallos', province: 'Tungurahua' }), 'Av. 1, Cevallos, Tungurahua');
    assert.equal(format.formatAddress(null), 'Sin dirección registrada');
});

const variant = (sku, name) => ({ sku, translations: [{ languageCode: 'en', name: `EN ${name}` }, { languageCode: 'es', name }] });
const childOrder = (extra = {}) => ({
    id: 21, code: 'CH-1', currencyCode: 'USD', type: 'Seller', customerId: 5, aggregateOrderId: 20,
    customer: { firstName: 'María', lastName: 'Sánchez', emailAddress: 'maria@calzarte.test' },
    lines: [{ quantity: 2, proratedLinePriceWithTax: 8000, productVariant: variant('NK-38', 'Zapatilla 38') }, { quantity: 1, proratedLinePriceWithTax: 4000, productVariant: variant('NK-39', 'Zapatilla 39') }],
    payments: [{ id: 2, method: 'aggregate-payment-share', state: 'Settled', transactionId: 'aggregate-20-21' }, { id: 1, method: 'paypal-taller', state: 'Declined' }],
    fulfillments: [{ id: 7, method: 'Servientrega', trackingCode: 'SV-1' }, { id: 3, method: 'Tramaco', trackingCode: 'TR-0' }],
    shippingAddress: { streetLine1: 'Av. 1', city: 'Cevallos' },
    subTotalWithTax: 12000, shippingWithTax: 500, totalWithTax: 12500, ...extra,
});
const aggregate = { code: 'AGG-1', payments: [{ id: 9, method: PAYPAL_HANDLER_CODE, state: 'Settled', transactionId: 'PAYPAL-1', updatedAt: new Date('2026-11-16T15:00:00Z') }], shippingLines: [{ shippingMethod: { translations: [{ languageCode: 'es', name: 'Servientrega' }] } }] };
const sellerData = (order = childOrder()) => ({ order, aggregate, workshop: { businessName: 'Nike Cevallos', adminEmail: 'nike@calzarte.test' }, recipient: order.customer.emailAddress });

test('el contenido de los pedidos usa el código del cliente, el pago real y el último despacho', () => {
    const receipt = content.paymentReceiptVars(sellerData(), links);
    assert.equal(receipt.orderCode, 'AGG-1', 'el cliente conoce el código del pedido principal');
    assert.equal(receipt.paymentMethod, 'PayPal', 'si se cobró el carrito, el método es el del pedido principal');
    assert.equal(receipt.reference, 'PAYPAL-1');
    assert.deepEqual(receipt.lines, [{ name: 'Zapatilla 38', quantity: 2, lineTotal: '$80,00' }, { name: 'Zapatilla 39', quantity: 1, lineTotal: '$40,00' }]);
    assert.deepEqual([receipt.subtotal, receipt.shipping, receipt.total, receipt.totalPairs], ['$120,00', '$5,00', '$125,00', 3]);
    assert.equal(receipt.actionUrl, links.order('AGG-1'));
    const own = content.paymentReceiptVars(sellerData(childOrder({ payments: [{ id: 4, method: 'transferencia-validada', state: 'Settled', transactionId: 'REF-7', metadata: { institution: 'Banco Pichincha' } }] })), links);
    assert.deepEqual([own.paymentMethod, own.reference], ['Transferencia o billetera digital · Banco Pichincha', 'REF-7']);

    const shipped = content.orderShippedVars(sellerData(), links);
    assert.deepEqual([shipped.carrier, shipped.trackingCode, shipped.address], ['Servientrega', 'SV-1', 'Av. 1, Cevallos']);
    const sale = content.sellerNewSaleVars(sellerData(), links);
    assert.deepEqual([sale.orderCode, sale.customer, sale.shippingMethod, sale.totalPairs, sale.actionUrl], ['CH-1', 'María Sánchez', 'Servientrega', 3, links.dispatch], 'el taller ve el código de su pedido');
    assert.deepEqual(sale.lines.map(line => line.sku), ['NK-38', 'NK-39']);
    assert.equal(content.orderCancelledVars(sellerData(), RESERVATION_EXPIRED_REASON, links).reason, 'La reserva venció antes de que se confirmara el pago.');

    const placed = content.orderPlacedVars({ code: 'AGG-1', currencyCode: 'USD', customer: { firstName: 'María' } }, [{ name: 'Nike Cevallos', lines: childOrder().lines, totalWithTax: 12500 }, { name: 'Taller Dos', lines: [{ quantity: 1 }], totalWithTax: 4000 }], new Date('2026-11-16T22:30:00Z'), links);
    assert.deepEqual(placed.workshops, [{ name: 'Nike Cevallos', pairs: 3, amount: '$125,00' }, { name: 'Taller Dos', pairs: 1, amount: '$40,00' }]);
    assert.deepEqual([placed.totalPairs, placed.total, placed.actionUrl], [4, '$165,00', links.checkout]);
});

/** Contexto, inyector y servicio de datos falsos para ejecutar los manejadores como lo hace EmailPlugin. */
const ctx = new RequestContext({ apiType: 'shop', channel: { id: 1, code: '__default_channel__' }, languageCode: 'es', isAuthorized: true, authorizedAsOwnerOnly: false });
const fakeData = {
    customerOfUser: async () => ({ firstName: 'María', emailAddress: 'maria@calzarte.test' }),
    customer: async (_ctx, id) => (id === 5 ? { firstName: 'María', emailAddress: 'maria@calzarte.test' } : null),
    reservedOrder: async () => ({ order: { code: 'AGG-1', currencyCode: 'USD', customer: { firstName: 'María', emailAddress: 'maria@calzarte.test' } }, workshops: [{ name: 'Nike Cevallos', lines: [{ quantity: 2 }], totalWithTax: 8000 }] }),
    sellerOrder: async () => sellerData(),
    cancellationReason: async () => 'El monto no coincide',
    proofReview: async () => ({ workshop: { businessName: 'Nike Cevallos', adminEmail: 'nike@calzarte.test' }, orderCode: 'CH-1', customer: { firstName: 'María', lastName: 'Sánchez' } }),
};
const injector = { get: token => { assert.equal(token, NotificationDataService); return fakeData; } };
const handle = (type, event) => handlerOf(type).handle(event, globals, injector);
const user = auth => new User({ id: 3, identifier: 'maria@calzarte.test', authenticationMethods: [new NativeAuthenticationMethod({ identifier: 'maria@calzarte.test', ...auth })] });
const transition = (toState, order = childOrder(), fromState = 'ArrangingPayment') => new OrderStateTransitionEvent(fromState, toState, ctx, order);

test('los manejadores eligen destinatario, asunto y enlaces de cada evento', async () => {
    let job = await handle('email-verification', new AccountRegistrationEvent(ctx, user({ verificationToken: 'tok-1' })));
    assert.deepEqual([job.recipient, job.subject, job.templateVars.customerName, job.templateVars.actionUrl], ['maria@calzarte.test', 'Confirma tu correo en CalzArte', 'María', links.verify('tok-1')]);
    assert.equal(await handle('email-verification', new AccountRegistrationEvent(ctx, user({}))), undefined, 'sin token (cuenta ya verificada) no hay correo');
    job = await handle('password-reset', new PasswordResetEvent(ctx, user({ passwordResetToken: 'tok-2' })));
    assert.equal(job.templateVars.actionUrl, links.resetPassword('tok-2'));
    job = await handle('email-address-change', new IdentifierChangeRequestEvent(ctx, user({ pendingIdentifier: 'nuevo@calzarte.test', identifierChangeToken: 'tok-3' })));
    assert.deepEqual([job.recipient, job.templateVars.newEmail, job.templateVars.actionUrl], ['nuevo@calzarte.test', 'nuevo@calzarte.test', links.changeEmail('tok-3')]);
    job = await handle('account-welcome', new AccountVerifiedEvent(ctx, { firstName: 'María', emailAddress: 'maria@calzarte.test' }));
    assert.deepEqual([job.recipient, job.templateVars.actionUrl, job.templateVars.helpUrl], ['maria@calzarte.test', links.catalog, links.help]);

    for (const type of ['CUSTOMER_PASSWORD_UPDATED', 'CUSTOMER_PASSWORD_RESET_VERIFIED']) {
        job = await handle('password-changed', new HistoryEntryEvent(ctx, { customer: { id: 5 }, createdAt: new Date('2026-11-16T15:00:00Z') }, 'created', 'customer', { type, data: {} }));
        assert.deepEqual([job.recipient, job.subject, job.templateVars.actionUrl], ['maria@calzarte.test', 'Tu contraseña de CalzArte cambió', links.forgotPassword], type);
    }
    assert.equal(await handle('password-changed', new HistoryEntryEvent(ctx, { customer: { id: 5 } }, 'created', 'customer', { type: 'CUSTOMER_ADDRESS_CREATED', data: {} })), undefined);
});

test('un correo por evento de pedido: el principal avisa la compra y cada taller su parte', async () => {
    let job = await handle('order-placed', new MarketplaceOrderReservedEvent(ctx, 20, new Date('2026-11-16T22:30:00Z')));
    assert.deepEqual([job.recipient, job.subject, job.templateVars.workshops.length], ['maria@calzarte.test', 'Recibimos tu pedido {{ orderCode }}', 1]);
    job = await handle('payment-receipt', transition('PaymentSettled'));
    assert.deepEqual([job.recipient, job.templateVars.orderCode, job.templateVars.workshop], ['maria@calzarte.test', 'AGG-1', 'Nike Cevallos']);
    job = await handle('seller-new-sale', transition('PaymentSettled'));
    assert.deepEqual([job.recipient, job.templateVars.orderCode], ['nike@calzarte.test', 'CH-1'], 'el aviso de venta va al correo de administración del taller');
    job = await handle('order-shipped', transition('Shipped', childOrder(), 'PaymentSettled'));
    assert.equal(job.templateVars.trackingCode, 'SV-1');
    job = await handle('order-cancelled', transition('Cancelled'));
    assert.deepEqual([job.templateVars.reason, job.templateVars.actionUrl], ['El monto no coincide', links.catalog]);
    job = await handle('seller-proof-review', new PaymentProofSubmittedEvent(ctx, { orderId: 21, channelId: 2, amount: 8000, currencyCode: 'USD', reference: 'REF-1', institution: 'Banco Pichincha', expiresAt: new Date('2026-11-16T22:30:00Z') }));
    assert.deepEqual([job.recipient, job.templateVars.amount, job.templateVars.customer, job.templateVars.actionUrl], ['nike@calzarte.test', '$80,00', 'María Sánchez', links.dispatchOrder(21)]);

    for (const type of ['payment-receipt', 'seller-new-sale', 'order-shipped', 'order-cancelled']) {
        const state = { 'order-shipped': 'Shipped', 'order-cancelled': 'Cancelled' }[type] ?? 'PaymentSettled';
        assert.equal(await handle(type, transition(state, { ...childOrder(), type: 'Aggregate' })), undefined, `${type}: el pedido principal no duplica correos`);
        assert.equal(await handle(type, transition(state, childOrder(), 'Modifying')), undefined, `${type}: una modificación no reenvía el correo`);
        assert.equal(await handle(type, transition(state, { ...childOrder(), customerId: null })), undefined, `${type}: sin cliente no hay destinatario`);
    }
    assert.equal(await handle('payment-receipt', transition('PaymentAuthorized')), undefined);
});

test('los dominios publican sus eventos y la configuración usa RGE con SMTP opcional', () => {
    const reservation = read('src/plugins/marketplace/reservation.service.ts');
    assert.equal((reservation.match(/publish\(new MarketplaceOrderReservedEvent\(tx, ?orderId, ?expiresAt\)\)/g) || []).length, 2, 'ambos caminos de la reserva');
    assert.doesNotMatch(reservation, /'Reserva expirada automáticamente|'Cancelación de la orden principal'/, 'los motivos son constantes compartidas');
    const config = read('src/vendure-config.ts');
    assert.doesNotMatch(config, /defaultEmailHandlers|localhost:8080|noreply@example\.com/);
    assert.match(config, /handlers: calzarteEmailHandlers,\n\s+emailGenerator: new RgeEmailGenerator\(\)/);
    assert.doesNotMatch(config, /MARKETPLACE_ADMIN_EMAIL/, 'ECOMM-100: el aviso usa el correo de soporte, no una variable');
    assert.match(config, /NotificationsPlugin,/);
    assert.match(config, /if \(smtpHost && !process\.env\.EMAIL_FROM\?\.trim\(\)\) throw/);
    const env = read('.env.example');
    for (const name of ['EMAIL_FROM', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASSWORD', 'STOREFRONT_URL', 'DASHBOARD_URL']) assert.match(env, new RegExp(`^${name}=`, 'm'), name);
    // ECOMM-126: la versión con parche, forzada también para @vendure/email-plugin con `overrides`.
    const emailPluginHandlebars = require(require.resolve('handlebars/package.json', { paths: [path.dirname(require.resolve('@vendure/email-plugin/package.json'))] })).version;
    assert.equal(JSON.parse(read('package.json')).dependencies.handlebars, emailPluginHandlebars, 'la misma versión que usa @vendure/email-plugin');
    assert.equal(emailPluginHandlebars, '4.7.10');
});

test('registro y estado de talleres: correo al taller y aviso al administrador del marketplace (ECOMM-99)', async () => {
    const { SellerRegisteredEvent } = require('../src/plugins/multivendor/events/seller-registered.event');
    const { SellerProfileStatusChangedEvent } = require('../src/plugins/multivendor/events/seller-profile-status-changed.event');
    const profile = (status, extra = {}) => ({ id: 4, businessName: 'Taller Uno', slug: 'taller-uno', ruc: '1710034065001', adminEmail: 'ana@taller.test', adminFirstName: 'Ana', adminLastName: 'Pérez', adminPhone: '096 264 6958', paymentModalities: { transferenciaBancaria: true, pagoEnLocal: false, paypal: false, billeterasDigitales: ['PEIGO', 'DEUNA'] }, status, rejectionReason: null, ...extra });
    const registered = status => new SellerRegisteredEvent(ctx, profile(status), {}, {}, {}, {});

    let job = await handle('seller-registration-received', registered('PENDING_APPROVAL'));
    assert.deepEqual([job.recipient, job.subject, job.templateVars.paymentMethods, job.templateVars.actionUrl], ['ana@taller.test', 'Recibimos la solicitud de {{ workshop }}', 'Transferencia bancaria · DeUna · Peigo', links.help]);
    assert.equal(await handle('seller-registration-received', registered('ACTIVE')), undefined, 'un alta ya activa (dashboard) no es una solicitud');

    // ECOMM-100: el aviso al administrador va al correo de soporte; el notificador publica el evento solo si existe.
    const { SellerRegistrationAdminNoticeEvent } = require('../src/plugins/notifications/events/seller-registration-admin-notice.event');
    job = await handle('seller-registration-admin', new SellerRegistrationAdminNoticeEvent(ctx, profile('PENDING_APPROVAL'), 'soporte@calzarte.test'));
    assert.deepEqual([job.recipient, job.subject, job.templateVars.actionUrl, job.templateVars.phone, job.templateVars.responsible], ['soporte@calzarte.test', 'Nueva solicitud de taller: {{ workshop }}', links.sellerReview(4), '096 264 6958', 'Ana Pérez']);

    const { SellerRegistrationNotifier } = require('../src/plugins/notifications/services/seller-registration-notifier.service');
    const published = [];
    const bus = { publish: async event => { published.push(event); } };
    const notifier = email => new SellerRegistrationNotifier(bus, { contact: async () => (email === undefined ? null : { email }) });
    await notifier(' soporte@calzarte.test ').notify(registered('PENDING_APPROVAL'));
    assert.equal(published.length, 1);
    assert.ok(published[0] instanceof SellerRegistrationAdminNoticeEvent);
    assert.deepEqual([published[0].recipient, published[0].profile.businessName], ['soporte@calzarte.test', 'Taller Uno']);
    for (const email of [undefined, null, '', '   ']) await notifier(email).notify(registered('PENDING_APPROVAL'));
    assert.equal(published.length, 1, 'sin correo de soporte no hay aviso');
    await new SellerRegistrationNotifier(bus, { contact: async () => { throw new Error('sin base'); } }).notify(registered('PENDING_APPROVAL'));
    assert.equal(published.length, 1, 'un fallo al leer el contacto no rompe el registro');
    const notifierSource = read('src/plugins/notifications/services/seller-registration-notifier.service.ts');
    assert.match(notifierSource, /filter\(event => event\.profile\.status === SellerProfileStatus\.PENDING_APPROVAL\)/, 'solo solicitudes pendientes');
    assert.match(read('src/plugins/support/support.plugin.ts'), /exports: \[SupportService\]/, 'el correo de soporte se lee por el servicio exportado');

    const changed = (status, reason) => new SellerProfileStatusChangedEvent(ctx, profile(status, { rejectionReason: reason }));
    job = await handle('seller-approved', changed('ACTIVE'));
    assert.deepEqual([job.recipient, job.subject, job.templateVars.actionUrl, job.templateVars.storefrontPage], ['ana@taller.test', '{{ workshop }} ya vende en CalzArte', links.dashboardLogin, links.workshop('taller-uno')]);
    job = await handle('seller-rejected', changed('REJECTED', 'El RUC no coincide'));
    assert.deepEqual([job.subject, job.templateVars.reason], ['Tu solicitud de {{ workshop }} no fue aprobada', 'El RUC no coincide']);
    job = await handle('seller-suspended', changed('SUSPENDED', ''));
    assert.deepEqual([job.subject, job.templateVars.reason], ['Suspendimos la cuenta de {{ workshop }}', 'Sin motivo indicado.']);
    // ECOMM-152: el tercer strike tiene su propio correo, con los strikes como motivo.
    job = await handle('seller-blocked', changed('BLOCKED', 'Tercer strike: producto no entregado.'));
    assert.deepEqual([job.subject, job.templateVars.reason], ['Bloqueamos el acceso de {{ workshop }} por 3 strikes', 'Tercer strike: producto no entregado.']);
    for (const [type, status] of [['seller-approved', 'REJECTED'], ['seller-rejected', 'ACTIVE'], ['seller-suspended', 'PENDING_APPROVAL'], ['seller-suspended', 'BLOCKED'], ['seller-blocked', 'SUSPENDED']]) {
        assert.equal(await handle(type, changed(status)), undefined, `${type} no se envía con ${status}`);
    }
    assert.equal(render('seller-approved', SAMPLES['seller-approved']).subject, 'Taller Uno ya vende en CalzArte');
    assert.equal(content.sellerPaymentMethods(null), 'Sin modalidades declaradas');
    assert.match(read('src/plugins/multivendor/services/seller-profile.service.ts'), /publish\(new SellerProfileStatusChangedEvent\(ctx, profile\)\)/, 'aprobar, rechazar y suspender publican el evento');
});

test('ECOMM-127: al extender el plazo, el comprador recibe el nuevo vencimiento y el acuerdo', async () => {
    const { reservationExtendedVars } = require('../src/plugins/notifications/email-content');
    const vars = reservationExtendedVars(
        { order: { code: 'CH-1', customer: { firstName: 'María', lastName: 'Sánchez' }, aggregateOrderId: null }, aggregate: { code: 'AGG-1' }, workshop: { businessName: 'Wonderland' } },
        { expiresAt: new Date('2026-11-26T23:00:00Z'), reason: 'Pago por transferencia confirmado por teléfono' },
        links,
    );
    assert.equal(vars.customerName, 'María');
    assert.equal(vars.workshop, 'Wonderland');
    assert.equal(vars.reason, 'Pago por transferencia confirmado por teléfono');
    assert.equal(vars.actionUrl, links.checkout);
    assert.match(vars.deadline, /26 de noviembre de 2026/);
});

test('ECOMM-164: al rechazar y retener la reserva, el comprador recibe el motivo, el plazo y el enlace a su pedido', () => {
    const { paymentProofRetryVars } = require('../src/plugins/notifications/email-content');
    const data = { order: { code: 'CH-1', customer: { firstName: 'María', lastName: 'Sánchez' }, aggregateOrderId: 20 }, aggregate: { code: 'AGG-1' }, workshop: { businessName: 'Wonderland' } };
    const vars = paymentProofRetryVars(data, { expiresAt: new Date('2026-11-26T23:00:00Z'), reason: 'La referencia no coincide' }, links);
    assert.deepEqual([vars.workshop, vars.orderCode, vars.reason, vars.actionUrl], ['Wonderland', 'AGG-1', 'La referencia no coincide', links.order('AGG-1')]);
    assert.match(vars.deadline, /26 de noviembre de 2026/);
    assert.equal(paymentProofRetryVars(data, { expiresAt: null, reason: 'x' }, links).deadline, 'el plazo de tu reserva');
    const { subject, body } = render('payment-proof-retry', SAMPLES['payment-proof-retry']);
    assert.equal(subject, 'Envía otro comprobante para tu pedido AGG-1');
    assert.match(body, /Tus pares siguen reservados/);
    assert.match(body, />Motivo<\/td>/);
});
