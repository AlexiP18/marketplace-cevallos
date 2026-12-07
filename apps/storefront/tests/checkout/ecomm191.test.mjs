import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {cartLineAttributes} from '../../src/features/catalog/cart-line-model.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));

test('ECOMM-191: el resumen del checkout muestra las características del par por etiqueta', () => {
    const summary = read('features/checkout/routes/order-summary.tsx');
    assert.match(read('features/checkout/graphql.ts'), /sku\s+options \{\s+name\s+group \{\s+code\s+\}\s+\}/, 'la consulta trae las opciones de la variante');
    assert.match(summary, /import \{cartLineAttributes\} from '@\/features\/catalog\/cart-line-model\.mjs';/, 'misma regla que el carrito lateral');
    assert.match(summary, /const attributes = cartLineAttributes\(line\.productVariant\.options\);/);
    assert.match(summary, /<dt className="text-muted-foreground">\{t\(ATTRIBUTE_LABELS\[attribute\.key\]\)\}<\/dt>/);
    assert.match(summary, /\{t\('qty', \{quantity: line\.quantity\}\)\} × <Price value=\{line\.unitPriceWithTax\}/, 'cantidad con el precio unitario');
    assert.match(summary, /\) : line\.productVariant\.name !== line\.productVariant\.product\.name && \(/, 'sin opciones, el nombre de la variante como antes');
    const options = [{name: 'Cuero', group: {code: 'calzado-capellada'}}, {name: '29', group: {code: 'talla'}}, {name: 'Caucho', group: {code: 'calzado-suela'}}, {name: 'Negro / Blanco / Café', group: {code: 'color'}}];
    assert.deepEqual(cartLineAttributes(options).map(item => item.key), ['color', 'talla', 'capellada', 'suela']);
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = json(`features/checkout/messages/${locale}.json`);
        for (const key of ['summaryColor', 'summarySize', 'summaryUpper', 'summarySole']) assert.ok(Checkout[key], `${locale}.${key}`);
    }
    assert.equal(json('features/checkout/messages/es.json').Checkout.summaryUpper, 'Capellada');
});

test('ECOMM-191: el cupón y el WhatsApp de cada taller se despliegan desde viñetas cerradas, una a la vez', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    const card = panel.slice(panel.indexOf('function WorkshopPayment('));
    assert.match(card, /const \[extra, setExtra\] = useState<"coupon" \| "whatsapp" \| null>\(null\);/, 'cerradas al inicio y una sola abierta');
    assert.match(card, /open=\{extra === "coupon"\} onToggle=\{\(\) => setExtra\(extra === "coupon" \? null : "coupon"\)\}/);
    assert.match(card, /open=\{extra === "whatsapp"\} onToggle=\{\(\) => setExtra\(extra === "whatsapp" \? null : "whatsapp"\)\}/);
    assert.match(card, /<div id=\{`\$\{instruction\.channelCode\}-coupon`\} hidden=\{extra !== "coupon"\} data-extra-panel="coupon">\s*<WorkshopCoupon/, 'el cupón sigue montado al cerrarse');
    assert.match(card, /id=\{`\$\{instruction\.channelCode\}-whatsapp`\} hidden=\{extra !== "whatsapp"\}[^>]*data-whatsapp-pay/);
    assert.match(card, /t\("couponPillApplied", \{ code: instruction\.couponCodes\.join\(", "\) \}\)/, 'con el cupón aplicado, la viñeta muestra el código');
    const pill = panel.slice(panel.indexOf('function ExtraPill('), panel.indexOf('function WorkshopCoupon('));
    assert.match(pill, /<button type="button" aria-expanded=\{open\} aria-controls=\{id\}/, 'botón de divulgación accesible');
    assert.match(pill, /min-h-10/, 'objetivo táctil de 40 px');
    assert.match(pill, /motion-reduce:transition-none/);
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = json(`features/checkout/messages/${locale}.json`);
        for (const key of ['couponPill', 'couponPillApplied', 'whatsappPill', 'workshopExtrasLabel']) assert.ok(Checkout[key], `${locale}.${key}`);
    }
    assert.equal(json('features/checkout/messages/es.json').Checkout.whatsappPill, 'WhatsApp y preguntas');
});

test('ECOMM-191: en «Productos del pedido» el WhatsApp del taller es una viñeta en la fila de su nombre', () => {
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    const row = detail.slice(detail.indexOf('data-order-workshop-row'), detail.indexOf('<ul className="divide-y">'));
    assert.ok(row.indexOf('data-order-workshop-header') < row.indexOf('<WhatsappPill'), 'la viñeta va en la misma fila, después del nombre');
    assert.match(row, /<WhatsappPill href=\{href\} label=\{t\('workshopWhatsapp', \{workshop: group\.workshop\.name\}\)\} text=\{t\('workshopWhatsappPill'\)\}\/>/);
    assert.doesNotMatch(detail, /data-order-workshop-whatsapp><WhatsappPayLink/, 'ya no es un botón grande en su propia fila');
    const pill = read('features/checkout/whatsapp-pay-link.tsx');
    assert.match(pill, /export function WhatsappPill\(\{href, label, text\}[^]*?aria-label=\{label\}/, 'nombre accesible completo');
    assert.match(pill, /min-h-8 shrink-0/, 'al menos 24 px de alto');
    for (const locale of ['es', 'en', 'de']) assert.ok(json(`features/account/messages/${locale}.json`).Account.workshopWhatsappPill, locale);
});
