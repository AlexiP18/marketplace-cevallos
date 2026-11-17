import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('el paso de pago nombra la transferencia bancaria junto a billetera y PayPal (ECOMM-92)', () => {
    const step = read('features/checkout/routes/steps/payment-step.tsx');
    assert.match(step, /<Landmark className="h-6 w-6 text-emerald-600" aria-hidden="true" \/>/);
    assert.match(step, /\[\{ icon: Landmark, key: "methodTransfer" \}, \{ icon: QrCode, key: "methodWallet" \}, \{ icon: Globe, key: "methodPayPal" \}\]/, 'la transferencia primero');
});

test('cada taller muestra la transferencia con pasos, código, plazo y datos para copiar (ECOMM-92)', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /<section className="space-y-3 rounded-lg border bg-muted\/30 p-3" aria-labelledby=\{`transfer-\$\{instruction\.channelCode\}`\}>/);
    assert.match(panel, /t\("transferStepAmount", \{ amount: amountText, workshop: instruction\.workshop \}\)/);
    assert.match(panel, /details\.orderCode && <li>\{t\("transferStepReference", \{ code: details\.orderCode \}\)\}<\/li>/);
    assert.match(panel, /deadline \? t\("transferStepProofBy", \{ deadline \}\) : t\("transferStepProof"\)/, 'sin plazo conocido, el paso no inventa una fecha');
    assert.match(panel, /hourCycle: "h23"/, 'sin «p. m.:» antes de los dos puntos');
    for (const copy of ['copy={instruction.bankAccount.accountNumber}', 'copy={instruction.bankAccount.accountHolderId}', 'copy={(instruction.amount / 100).toFixed(2)}', 'copy={details.orderCode}']) {
        assert.ok(panel.includes(copy), copy);
    }
    assert.match(panel, /institutions=\{details\.institutions\}/);
    const actions = read('features/checkout/routes/actions.ts');
    assert.match(actions, /activeOrder\{code\} financialInstitutionNames\}/);
    assert.match(actions, /marketplaceCheckoutJob\(id:\$id\)\{result\}/, 'el plazo es el de la reserva');
    const copyButton = read('features/checkout/copy-button.tsx');
    assert.match(copyButton, /navigator\.clipboard\.writeText\(value\)/);
    assert.match(copyButton, /<span aria-live="polite">\{copied \? t\('copied'\) : t\('copy'\)\}<\/span>/);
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
