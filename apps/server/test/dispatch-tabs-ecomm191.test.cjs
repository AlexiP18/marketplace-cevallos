const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

test('ECOMM-191: en la revisión de pagos, tiempo, cliente y comprobante van en pestañas', () => {
    const page = read('plugins/warehouse/dashboard/dispatch-page.tsx');
    const review = page.slice(page.indexOf('function ReviewSection'), page.indexOf('// ---------- Despacho ----------'));
    const tabs = review.indexOf('<DetailTabs id={detailId} value={shownTab} options={detailTabs} onChange={setDetailTab} />');
    const time = review.indexOf('<DetailPanel id={detailId} tab="time" value={shownTab}>');
    const customer = review.indexOf('<DetailPanel id={detailId} tab="customer" value={shownTab}>');
    const proof = review.indexOf('<DetailPanel id={detailId} tab="proof" value={shownTab}>');
    const decisions = review.indexOf('data-review-actions');
    assert.ok(tabs > 0 && tabs < time && time < customer && customer < proof && proof < decisions, 'pestañas arriba, en el orden Tiempo, Cliente y Comprobante, y las decisiones debajo');
    const timePanel = review.slice(time, customer);
    assert.ok(timePanel.includes('<ReservationCountdown orderId={order.id} canAddTime />') && timePanel.indexOf('<ReservationCountdown') < timePanel.indexOf('data-extend-reservation'), 'contador y luego extender el plazo');
    const proofPanel = review.slice(proof, decisions);
    assert.ok(proofPanel.includes('title="Comprobante"') && proofPanel.includes('<ProofViewer'), 'datos e imagen del comprobante');
    assert.match(review, /useEffect\(\(\) => \{ setDetailTab\(pendingPayment \? 'time' : 'proof'\); \}, \[order\?\.id, pendingPayment\]\);/, 'un pedido por pagar abre en Tiempo');
    assert.match(review, /const detailTabs = pendingPayment \? DETAIL_TABS : DETAIL_TABS\.filter\(item => item\.id !== 'time'\);/);
    const component = page.slice(page.indexOf('function DetailTabs('), page.indexOf('function DetailPanel('));
    assert.match(component, /role="tablist"/);
    assert.match(component, /role="tab" id=\{`\$\{id\}-tab-\$\{option\.id\}`\}\s+aria-selected=\{value === option\.id\} aria-controls=\{`\$\{id\}-panel-\$\{option\.id\}`\} tabIndex=\{value === option\.id \? 0 : -1\}/);
    for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) assert.ok(component.includes(`'${key}'`), `teclado: ${key}`);
    assert.match(page, /<div role="tabpanel" id=\{`\$\{id\}-panel-\$\{tab\}`\} aria-labelledby=\{`\$\{id\}-tab-\$\{tab\}`\} hidden=\{value !== tab\}/, 'los paneles siguen montados: el formulario del plazo no pierde lo escrito');
});
