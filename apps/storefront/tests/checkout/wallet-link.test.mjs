import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('el pago a cada taller muestra el QR si existe y el botón del enlace de la billetera (ECOMM-84)', () => {
    const actions = read('features/checkout/routes/actions.ts');
    assert.match(actions, /wallets\{wallet name qr\{preview\} paymentUrl\}/);
    assert.match(actions, /qr: \{preview: string\} \| null; paymentUrl: string \| null/);
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /const link = safeHttpsUrl\(wallet\.paymentUrl\);/, 'el enlace se vuelve a validar en la tienda');
    assert.match(panel, /\{wallet\.qr && \(/);
    assert.match(panel, /target="_blank"\s*rel="noopener noreferrer"/);
    assert.match(panel, /t\("payWithWallet", \{ wallet: wallet\.name \}\)/);
    assert.match(panel, /t\("walletLinkHost", \{ host: new URL\(link\)\.hostname \}\)/);
});

test('los textos del pago con billetera existen en los tres idiomas', () => {
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/checkout/messages/${locale}.json`)).Checkout;
        for (const key of ['payWithWallet', 'walletLinkHost', 'scanQrTitle']) assert.ok(messages[key], `${locale}.${key}`);
        assert.match(messages.payWithWallet, /\{wallet\}/);
        assert.match(messages.walletLinkHost, /\{host\}/);
        assert.match(messages.manualInstructionsHelp, /QR/);
    }
});
