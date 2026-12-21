const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { paymentContact } = require('../src/plugins/warehouse/dashboard/payment-contact');
const { OTHER_REASON, REASON_LIMITS, REJECTION_REASONS, rejectionReason } = require('../src/plugins/warehouse/dashboard/rejection-reasons');
const { caseOrderAmounts } = require('../src/plugins/reputation/reputation-rules');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');
const order = (over = {}) => ({ code: 'EMD9YD9N', state: 'ArrangingPayment', total: 2760, currency: 'USD', customer: 'Paula Villacres', email: 'paula@cliente.ec', phone: '097 456 4546', workshop: 'Calzado Pavis', operation: { status: 'PENDING', amount: 2760 }, ...over });
const message = href => decodeURIComponent(href.split('text=')[1]);

test('ECOMM-246: el chip de WhatsApp abre el chat del comprador con el pedido y el problema del pago', () => {
    const { whatsapp } = paymentContact(order());
    assert.match(whatsapp, /^https:\/\/wa\.me\/593974564546\?text=/);
    assert.match(message(whatsapp), /^Hola Paula, te escribimos de Calzado Pavis por el pago de tu pedido EMD9YD9N \(\$\s?27,60\): estamos revisando/);
    assert.match(message(paymentContact(order({ operation: { status: 'PENDING', amount: 2000 } })).whatsapp), /el importe de tu comprobante \(\$\s?20,00\) no coincide con el del pedido \(\$\s?27,60\)/);
    assert.match(message(paymentContact(order({ operation: { status: 'REJECTED', reason: 'No se lee.' } })).whatsapp), /rechazamos tu comprobante: No se lee\. Puedes enviar otro/);
    assert.doesNotMatch(message(paymentContact(order({ state: 'Cancelled', operation: { status: 'REJECTED', reason: 'No se lee' } })).whatsapp), /Puedes enviar otro/, 'cancelado, ya no admite otro comprobante');
    assert.match(message(paymentContact(order({ operation: {} })).whatsapp), /todavía no recibimos tu comprobante/);
});

test('ECOMM-246: sin celular de Ecuador no hay chip de WhatsApp, y sin correo no hay chip de correo', () => {
    assert.equal(paymentContact(order({ phone: '03 274 1234' })).whatsapp, null);
    assert.equal(paymentContact(order({ phone: undefined })).whatsapp, null);
    assert.equal(paymentContact(order({ email: '' })).email, null);
    const { email } = paymentContact(order({ email: 'a&b?c@cliente.ec' }));
    assert.match(email, /^mailto:a%26b%3Fc@cliente\.ec\?subject=Pago%20de%20tu%20pedido%20EMD9YD9N&body=/, 'el correo no agrega parámetros al enlace');
});

test('ECOMM-246: el motivo sale de la lista y solo «Otro» se escribe', () => {
    for (const reason of REJECTION_REASONS) {
        assert.equal(rejectionReason(reason, 'texto que no cuenta'), reason);
        assert.ok(reason.length >= REASON_LIMITS.min && reason.length <= REASON_LIMITS.max);
    }
    assert.equal(rejectionReason('', 'texto'), '', 'sin elegir no se confirma');
    assert.equal(rejectionReason('Un motivo que no está', ''), '');
    assert.equal(rejectionReason(OTHER_REASON, '   abc '), '');
    assert.equal(rejectionReason(OTHER_REASON, '  El banco lo devolvió '), 'El banco lo devolvió');
    assert.match(read('warehouse/services/warehouse.service.ts'), /reason\.trim\(\)\.length < 5 \|\| reason\.length > 500/, 'los mismos límites en el servidor');
    const page = read('warehouse/dashboard/dispatch-page.tsx');
    assert.match(page, /\{reasonChoice === OTHER_REASON && <label/);
    assert.match(page, /disabled=\{busy \|\| !reason\}/);
});

test('ECOMM-246: los chips van solo en la revisión de pagos y fuera del botón de la tarjeta', () => {
    const page = read('warehouse/dashboard/dispatch-page.tsx');
    assert.equal(page.split('actions={<PaymentContactChips').length - 1, 1);
    assert.match(page, /<\/button>\{actions\}<\/li>/);
});

test('ECOMM-246: el importe de un pedido cancelado se arma como se compró', () => {
    const line = { quantity: 1, listPrice: 2622, listPriceIncludesTax: true, taxLines: [{ taxRate: 15 }], adjustments: [{ type: 'PROMOTION', amount: -262 }] };
    const ship = [{ listPrice: 400, listPriceIncludesTax: true, taxLines: [] }];
    const expected = { lines: [{ unitPrice: 2622, total: 2622 }], subtotal: 2622, shipping: 400, discount: 262, total: 2760 };
    assert.deepEqual(caseOrderAmounts([line], ship, 2760), expected);
    assert.deepEqual(caseOrderAmounts([line], ship, null), expected, 'sin el total guardado da lo mismo');
    assert.equal(caseOrderAmounts([{ ...line, listPrice: 1000, listPriceIncludesTax: false, adjustments: null }], [], null).total, 1150, 'suma el IVA si el precio no lo incluye');
    assert.equal(caseOrderAmounts([], [], null).total, 0);
});

test('ECOMM-246: el pedido y el comprobante de un caso son solo del superadministrador', () => {
    assert.match(read('reputation/api/reputation.resolver.ts'), /@Allow\(Permission\.SuperAdmin\) @Query\(\)\n\s+reputationCaseOrder/);
    const service = read('reputation/services/reputation-case.service.ts');
    for (const method of ['caseProof', 'caseOrder']) assert.match(service, new RegExp(`async ${method}\\(ctx: RequestContext, id: ID\\)[^{]*\\{\\n\\s+this\\.reputation\\.assertSuperadmin\\(ctx\\);`), method);
    assert.match(read('warehouse/services/warehouse.service.ts'), /async proofForCase\([^\n]+\n\s+if \(!ctx\.userHasAllPermissions\(\[Permission\.SuperAdmin\]\)\) throw new ForbiddenError\(\);/);
    assert.match(read('reputation/dashboard/reputation-cases.tsx'), /<CaseOrder [^>]*open=\{item\.status === 'OPEN'\}/);
});
