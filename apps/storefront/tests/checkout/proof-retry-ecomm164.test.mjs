import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {retryNoticeKey, workshopPaymentStatus} from '../../src/features/checkout/payment-choice.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-164: cada rechazo con la reserva retenida avisa una vez', () => {
    assert.equal(retryNoticeKey({channelCode: 'w', proofReviewedAt: '2026-11-30T18:00:00Z'}), 'w:2026-11-30T18:00:00Z');
    assert.notEqual(retryNoticeKey({channelCode: 'w', proofReviewedAt: '2026-11-30T18:00:00Z'}), retryNoticeKey({channelCode: 'w', proofReviewedAt: '2026-11-30T19:00:00Z'}), 'un segundo rechazo vuelve a avisar');
    assert.equal(workshopPaymentStatus({paid: false, proofStatus: 'REJECTED'}), 'rejected');
});

test('ECOMM-164: el panel de pago abre un modal con el motivo y lleva al bloque del taller', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /item\.proofStatus === "REJECTED" && item\.proofReason/);
    assert.match(panel, /<ProofRetryDialog items=\{pendingRetries\} onClose=\{closeRetries\} \/>/);
    assert.match(panel, /data-workshop-payment=\{instruction\.channelCode\}/);
    assert.match(panel, /setOpenPanel\(focus\)/, 'abre el acordeón del taller (ECOMM-167)');
    assert.match(panel, /refetchInterval: \(query\) => \(query\.state\.data\?\.instructions\?\.some\(\(item\) => item\.proofStatus === "PENDING"\) \? 20_000 : false\)/, 'se entera del rechazo sin recargar');
    assert.match(panel, /data-proof-retry-reason/);
    assert.match(read('features/checkout/routes/actions.ts'), /proofStatus proofReason proofReviewedAt paid/);
    for (const locale of ['es', 'en', 'de']) {
        const {Checkout} = JSON.parse(read(`features/checkout/messages/${locale}.json`));
        for (const key of ['proofRetryTitle', 'proofRetryDescription', 'proofRetryBody', 'proofRetryReasonLabel', 'proofRetryAction', 'proofRetryFooter', 'proofRetryLater', 'proofRetryReason']) assert.ok(Checkout[key], `${locale}: ${key}`);
    }
});
