import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('el paso de pago nombra la transferencia bancaria junto a billetera y PayPal (ECOMM-92)', () => {
    // ECOMM-123: los tres medios son opciones propias del paso, con la transferencia primero. ECOMM-156: los de cada taller.
    const step = read('features/checkout/routes/steps/payment-step.tsx');
    assert.match(step, /const kinds = workshopKinds\(workshop\);/);
    assert.match(read('features/checkout/payment-choice.mjs'), /return PAYMENT_KINDS\.filter\(kind => workshopAccepts\(workshop, kind\)\);/);
    assert.match(step, /\{ transfer: Landmark, wallet: QrCode, paypal: Globe \}/);
    assert.match(read('features/checkout/payment-choice.mjs'), /export const PAYMENT_KINDS = \['transfer', 'wallet', 'paypal'\];/, 'la transferencia primero');
});

test('cada taller muestra la transferencia con pasos, código, plazo y datos para copiar (ECOMM-92)', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    // ECOMM-116: la transferencia es uno de los bloques numerados de medios de pago del taller.
    assert.match(panel, /\.\.\.\(instruction\.bankAccount \? \["transfer" as const\] : \[\]\)/);
    assert.match(panel, /\{option === "transfer" && instruction\.bankAccount && \(/);
    assert.match(panel, /t\("transferStepAmount", \{ amount: amountText, workshop: instruction\.workshop \}\)/);
    assert.match(panel, /details\.orderCode && <li>\{t\("transferStepReference", \{ code: details\.orderCode \}\)\}<\/li>/);
    assert.match(panel, /deadline \? t\("transferStepProofBy", \{ deadline \}\) : t\("transferStepProof"\)/, 'sin plazo conocido, el paso no inventa una fecha');
    assert.match(panel, /hourCycle: "h23"/, 'sin «p. m.:» antes de los dos puntos');
    for (const copy of ['copy={instruction.bankAccount.accountNumber}', 'copy={instruction.bankAccount.accountHolderId}', 'copy={(instruction.amount / 100).toFixed(2)}', 'copy={details.orderCode}']) {
        assert.ok(panel.includes(copy), copy);
    }
    assert.match(panel, /institutions=\{details\.institutions\}/);
    const actions = read('features/checkout/routes/actions.ts');
    assert.match(actions, /activeOrder\{code marketplaceReservations\{expiresAt status\}\} financialInstitutionNames\}/);
    assert.match(actions, /marketplaceCheckoutJob\(id:\$id\)\{result\}/, 'el plazo es el de la reserva');
    const copyButton = read('features/checkout/copy-button.tsx');
    assert.match(copyButton, /navigator\.clipboard\.writeText\(value\)/);
    assert.match(copyButton, /<span aria-live="polite">\{copied \? t\('copied'\) : text \?\? t\('copy'\)\}<\/span>/, 'ECOMM-133: «Copiar todo» cambia solo el texto visible');
    const proof = read('features/catalog/proof-upload.tsx');
    assert.match(proof, /list=\{institutions\.length \? institutionList : undefined\}/, 'sugerencias, pero se puede escribir otra');
    assert.match(proof, /<datalist id=\{institutionList\}>/);
});

test('los textos de la transferencia existen en es, en y de', () => {
    for (const lang of ['es', 'en', 'de']) {
        const checkout = JSON.parse(read(`features/checkout/messages/${lang}.json`)).Checkout;
        for (const key of ['methodTransfer', 'methodWallet', 'methodPayPal', 'bankTransferTitle', 'transferStepAmount', 'transferStepReference', 'transferStepProofBy', 'transferStepProof', 'transferAmount', 'transferReference', 'copy', 'copied']) {
            assert.ok(checkout[key], `${lang} ${key}`);
        }
        assert.doesNotMatch(checkout.bankTransferTitle, /^O |^Or /, `${lang}: la transferencia no es una opción secundaria`);
    }
});

test('los medios de pago van en bloques numerados y PayPal queda bajo el encabezado (ECOMM-116)', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /\.\.\.\(instruction\.paypal \? \["paypal" as const\] : \[\]\),\s*\.\.\.\(instruction\.wallets\.length \? \["wallet" as const\] : \[\]\)/);
    assert.match(panel, /data-payment-option=\{option\}/);
    assert.match(panel, /\{t\("paymentOr"\)\}/, 'separador «o» entre bloques');
    assert.match(panel, /<div className="relative isolate z-0">\s*<PayPalButton/, 'el iframe de PayPal no supera al encabezado fijo');
    for (const lang of ['es', 'en', 'de']) {
        const checkout = JSON.parse(read(`features/checkout/messages/${lang}.json`)).Checkout;
        for (const key of ['paymentOr', 'paymentOptionsFor', 'proofAfterManual', 'paymentWindowTitle', 'paymentWindowBody', 'paymentWindowRunning', 'paymentWindowPay', 'paymentWindowProof', 'paymentWindowAgree']) assert.ok(checkout[key], `${lang}: ${key}`);
        assert.match(checkout.paymentWindowTitle, /45/);
    }
});

test('el plazo de 45 minutos se avisa en la revisión y el contador flota a la vista (ECOMM-116)', () => {
    const review = read('features/checkout/routes/steps/review-step.tsx');
    assert.match(review, /t\(reserved \? "paymentWindowRunning" : "paymentWindowBody"\)/);
    assert.match(review, /jobRef\.current = stock\.id;[\s\S]*announceReservationChange\(\);/);
    // ECOMM-123: el contador flotante es global, en el layout de la tienda.
    assert.match(read('site/locale-layout.tsx'), /<Suspense fallback=\{null\}><GlobalReservationTimer\/><\/Suspense>/, 'fuera de Suspense, usePathname() rompe el prerender de producción');
    const timer = read('features/orders/reservation-countdown.tsx');
    assert.match(timer, /className=\{`fixed bottom-4 right-4 z-30/);
    assert.match(timer, /window\.addEventListener\(RESERVATION_CHANGED_EVENT, refresh\)/);
    // Revisión de la MR: una sola lectura y un solo reloj por pedido, compartidos por el aviso y el flotante.
    assert.match(timer, /const feeds = new Map<string, ReservationFeed>\(\);/);
    assert.match(timer, /const feed = feeds\.get\(key\) \?\? startFeed\(key, orderCode, activeOrder\);/);
    assert.match(timer, /if \(!feed\.listeners\.size\) feed\.stop\(\);/);
    // Revisión de la MR: una respuesta vieja (consulta periódica cruzada con el aviso de reserva) no reemplaza la nueva.
    assert.match(timer, /const request = \+\+latest;/);
    assert.match(timer, /if \(!stopped && request === latest\) \{\s*receivedAt = started;/);
});
