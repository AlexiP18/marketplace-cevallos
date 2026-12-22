const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const { effectiveOrderState, cancelledWorkshops, PURCHASE_IN_PROGRESS_STATES } = require('../src/plugins/marketplace/order-lifecycle');
const { formatSupportHours, parseSupportHours, maskSupportPhone, validateContactInput, SUPPORT_TIMES } = require('../src/plugins/support/support-rules');
const { withNewestCustomersFirst } = require('../src/plugins/multivendor/customer-list-order.interceptor');
const rules = require('../src/plugins/reputation/reputation-rules');

test('ECOMM-172: el estado del pedido de varios talleres sale de los pedidos de cada taller', () => {
    assert.equal(effectiveOrderState('PaymentSettled', []), 'PaymentSettled', 'sin talleres, el propio');
    assert.equal(effectiveOrderState('ArrangingPayment', ['Cancelled', 'Cancelled']), 'Cancelled', 'ningún taller cobró: sin validez');
    assert.equal(effectiveOrderState('ArrangingPayment', ['Shipped', 'Cancelled']), 'Shipped', 'los cancelados no cuentan');
    assert.equal(effectiveOrderState('ArrangingPayment', ['Shipped', 'PaymentSettled']), 'PartiallyShipped');
    assert.equal(effectiveOrderState('ArrangingPayment', ['Delivered', 'Shipped']), 'PartiallyDelivered');
    assert.equal(effectiveOrderState('ArrangingPayment', ['Shipped', 'ArrangingPayment']), 'ArrangingPayment', 'un taller todavía espera el pago');
    assert.deepEqual(cancelledWorkshops(['Shipped', 'Cancelled', 'Cancelled']), { cancelled: 2, total: 3 });
});

test('ECOMM-172: el pedido principal sin talleres cobrados se anula con una nota pública', () => {
    const service = read('src/plugins/marketplace/reservation.service.ts');
    const block = service.slice(service.indexOf('private async voidUnpaidAggregates()'));
    assert.match(block, /o\.type = 'Aggregate' AND o\.state = 'ArrangingPayment' AND o\.active = false/);
    assert.match(block, /NOT EXISTS \(SELECT 1 FROM "order" c WHERE c\."aggregateOrderId" = o\.id AND c\.state <> 'Cancelled'\)/);
    assert.match(block, /transitionToState\(tx, id, 'Cancelled'\)/);
    assert.match(block, /addNoteToOrder\(tx, \{ id, note: AGGREGATE_VOID_NOTE, isPublic: true \}\)/);
    assert.match(service, /AND r\.status = 'PENDING'\)`\);\n        await this\.voidUnpaidAggregates\(\);/);
});

test('ECOMM-170: con una compra en proceso la tienda no cambia los datos personales', () => {
    assert.deepEqual([...PURCHASE_IN_PROGRESS_STATES], ['ArrangingPayment', 'PaymentAuthorized', 'PaymentSettled']);
    const interceptor = read('src/plugins/marketplace/customer-profile-lock.interceptor.ts');
    assert.match(interceptor, /new Set\(\['updateCustomer', 'updateActiveCustomer', 'requestUpdateCustomerEmailAddress'\]\)/);
    assert.match(interceptor, /getFields\(\)\.registerCustomerAccount\) return next\.handle\(\)/, 'solo la Shop API');
    const service = read('src/plugins/marketplace/purchase-state.service.ts');
    assert.match(service, /\(o\.type <> 'Aggregate' AND o\.state = ANY\(\$2\) AND NOT \(\s*o\.state = 'PaymentSettled' AND EXISTS \([^)]*s\.state = 'Cancelled'\)\)\)/, 'ECOMM-247: salvo lo ya pagado de una compra con otro taller cancelado');
    assert.match(service, /OR \(o\.type = 'Aggregate' AND o\.active AND o\.state = 'ArrangingPayment'\)/);
});

test('ECOMM-174: horario con días y horas de una lista y teléfonos con máscara', () => {
    assert.equal(formatSupportHours({ fromDay: 'Lunes', toDay: 'Viernes', opens: '08:00', closes: '17:00' }), 'Lunes a viernes, 08:00 a 17:00');
    assert.equal(formatSupportHours({ fromDay: 'Sábado', toDay: 'Sábado', opens: '09:00', closes: '13:00' }), 'Sábado, 09:00 a 13:00');
    assert.equal(formatSupportHours({ fromDay: 'Viernes', toDay: 'Lunes', opens: '08:00', closes: '17:00' }), null, 'el último día no va antes del primero');
    assert.equal(formatSupportHours({ fromDay: 'Lunes', toDay: 'Viernes', opens: '17:00', closes: '08:00' }), null, 'cierra después de abrir');
    assert.deepEqual(parseSupportHours('Lunes a viernes, 08:00 a 17:00'), { fromDay: 'Lunes', toDay: 'Viernes', opens: '08:00', closes: '17:00' });
    assert.equal(parseSupportHours('De lunes a viernes de 8 a 5'), null);
    assert.equal(SUPPORT_TIMES[0], '05:00');
    assert.equal(SUPPORT_TIMES.at(-1), '23:30');
    assert.match(validateContactInput({ hours: 'todo el día' }).error, /días y las horas de la lista/);
    assert.equal(validateContactInput({ hours: 'Lunes a sábado, 08:30 a 18:00' }).value.hours, 'Lunes a sábado, 08:30 a 18:00');
    assert.equal(maskSupportPhone('0962646958999'), '096 264 6958', 'celular: 10 dígitos');
    assert.equal(maskSupportPhone('032741234567'), '03 274 1234', 'fijo: 9 dígitos');
    assert.equal(maskSupportPhone('03274', true), '032 74', 'WhatsApp siempre como celular');
    const page = read('src/plugins/support/dashboard/support-page.tsx');
    assert.match(page, /maxLength=\{12\} [^\n]*maskSupportPhone\(event\.target\.value\)/);
    assert.match(page, /maskSupportPhone\(event\.target\.value, true\)/);
    assert.match(page, /<HoursPicker value=\{draft\.hours \?\? ''\}/);
});

test('ECOMM-174: en Clientes los creados recientemente van primero, salvo otro orden elegido', () => {
    assert.deepEqual(withNewestCustomersFirst(undefined), { sort: { createdAt: 'DESC' } });
    assert.deepEqual(withNewestCustomersFirst({ take: 10, sort: {} }), { take: 10, sort: { createdAt: 'DESC' } });
    assert.deepEqual(withNewestCustomersFirst({ sort: { lastName: 'ASC' } }), { sort: { lastName: 'ASC' } });
    assert.match(read('src/plugins/multivendor/multivendor.plugin.ts'), /\{ provide: APP_INTERCEPTOR, useClass: CustomerListOrderInterceptor \}/);
});

test('ECOMM-173: decisiones del GAD Cevallos y bloqueo por suspensión', () => {
    assert.deepEqual(Object.keys(rules.CASE_DECISIONS.REPORT), ['KEEP_STRIKE', 'SUSPEND_ACCOUNT', 'ANNUL_STRIKE']);
    assert.deepEqual(Object.keys(rules.CASE_DECISIONS.CLAIM), ['SELLER_STRIKE', 'DISMISS']);
    assert.equal(rules.isCaseDecision('REPORT', 'SELLER_STRIKE'), false, 'un reporte no termina en strike al taller');
    assert.equal(rules.isCaseDecision('CLAIM', 'DISMISS'), true);
    assert.equal(rules.sellerCategoryForClaim('STRIKE_INJUSTO'), 'PAGO_RECHAZADO');
    assert.equal(rules.sellerCategoryForClaim('OTRO'), 'OTRO');
    assert.ok(rules.isStrikeCategory('SELLER', 'PAGO_RECHAZADO'));
    assert.equal(rules.customerIsBlocked(1, true), true, 'suspendido aunque tenga un strike');
    assert.equal(rules.customerIsBlocked(2, false), false);
    assert.equal(rules.customerIsBlocked(3, false), true);
});

test('ECOMM-173: el reporte exige el comprobante rechazado y guarda la evidencia; solo el GAD Cevallos decide', () => {
    const service = read('src/plugins/reputation/services/reputation-case.service.ts');
    assert.match(service, /evidence\.details\.status !== 'REJECTED'\) throw new UserInputError\('Solo se reporta al cliente después de rechazar su comprobante\.'\)/);
    assert.match(service, /proof: evidence\.proof \?\? ''/);
    assert.match(service, /if \(decision === 'SUSPEND_ACCOUNT'\) \{\n\s+record\.suspended = true;\n\s+await this\.reputation\.revokeCustomerSessions/);
    const resolver = read('src/plugins/reputation/api/reputation.resolver.ts');
    assert.match(resolver, /@Allow\(Permission\.SuperAdmin\) @Transaction\(\) @Mutation\(\)\n\s+decideReputationCase/);
    assert.match(resolver, /@Allow\(Permission\.UpdateSeller\) @Transaction\(\) @Mutation\(\)\n\s+reportCustomerFromPayment/, 'ECOMM-175: solo el administrador del taller');
    assert.match(resolver, /@Allow\(Permission\.Owner\) @Transaction\(\) @Mutation\(\)\n\s+submitReputationClaim/);
    const migration = read('src/migrations/1791779900000-reputation-cases.ts');
    assert.match(migration, /CREATE UNIQUE INDEX "UQ_marketplace_reputation_case_open" ON "marketplace_reputation_case" \("orderCode", "kind"\) WHERE "status" = 'OPEN'/);
    const auth = read('src/plugins/reputation/customer-reputation-authentication.ts');
    assert.match(auth, /if \(standing\.suspended\) return CUSTOMER_SUSPENDED_CODE;/);
    assert.match(read('src/plugins/reputation/services/reputation.service.ts'), /UPDATE marketplace_reputation_case SET suspended = false/, '«Restituir acceso» levanta la suspensión');
});

test('ECOMM-173: tras «Rechazar y liberar reserva» se pregunta si se reporta al cliente', () => {
    const page = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(page, /if \(rejecting === 'release' && canReport\) setReportFor\(\{ code: order\.code, customer: order\.customer, reason: reason\.trim\(\) \}\);/);
    assert.match(page, /const canReport = hasPermissions\(\['UpdateSeller'\]\) && !isSuperadmin\(channels\);/, 'ECOMM-175: el despachador no ve el modal');
    assert.match(page, /<ReportCustomerDialog payment=\{reportFor\} onClose=\{\(\) => setReportFor\(null\)\} \/>/);
    const dialog = read('src/plugins/warehouse/dashboard/report-customer-dialog.tsx');
    assert.match(dialog, />No reportar</);
    assert.match(dialog, /Reportar y registrar strike/);
    const reputation = read('src/plugins/reputation/dashboard/reputation-page.tsx');
    assert.match(reputation, /<TabsTrigger value="cases">Casos<\/TabsTrigger>/);
    assert.match(read('src/plugins/reputation/dashboard/case-order.tsx'), /Evidencia del comprobante/);
});
