import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const srcRoot = path.join(import.meta.dirname, '..', '..', 'src');
const read = rel => readFileSync(path.join(srcRoot, rel), 'utf8');

function walkFiles(dir) {
    const out = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walkFiles(full));
        else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full);
    }
    return out;
}

test('Opcion 2: no quedan selectores nativos ni NativeSelect en el storefront', () => {
    assert.equal(existsSync(path.join(srcRoot, 'components/ui/native-select.tsx')), false);
    const hits = [];
    for (const file of walkFiles(srcRoot)) {
        const content = readFileSync(file, 'utf8');
        if (/\bNativeSelect\b|<select\b/.test(content)) {
            hits.push(path.relative(srcRoot, file));
        }
    }
    assert.deepEqual(hits, []);
});

test('Opcion 2: privacidad LOPDP en flujos densos y reinicio de carga de comprobantes', () => {
    const upload = read('features/catalog/proof-upload.tsx');
    assert.match(upload, /data-openreplay-hidden=""/);
    assert.match(upload, /if \(input\.current\) input\.current\.value = "";/);

    for (const rel of [
        'features/checkout/routes/steps/manual-payment-panel.tsx',
        'features/checkout/routes/steps/address-form.tsx',
        'features/seller/registration/steps/tax-step.tsx',
        'features/seller/registration/steps/payments-step.tsx',
        'features/seller/registration/steps/admin-step.tsx',
        'features/seller/registration/steps/business-step.tsx',
    ]) {
        assert.match(read(rel), /data-openreplay-obscured=""/, `${rel}: falta data-openreplay-obscured`);
    }
});

test('Opcion 2: steppers semanticos con estado de paso actual en checkout y registro', () => {
    const checkout = read('features/checkout/routes/checkout-flow.tsx');
    assert.match(checkout, /aria-current=\{currentStep === step \? 'step' : undefined\}/);
    assert.match(checkout, /<nav[\s\S]*<ol/);

    const registration = read('features/seller/seller-registration-form.tsx');
    assert.match(registration, /aria-current=\{isCurrent \? 'step' : undefined\}/);
    assert.match(registration, /<nav[\s\S]*<ol/);
});
