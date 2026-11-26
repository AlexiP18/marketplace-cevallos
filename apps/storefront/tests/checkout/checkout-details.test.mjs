// ECOMM-133: dirección por calles, paso 4 completado, copiar la cuenta y comprobante con errores por campo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeStreet, splitStreet, STREET_LIMITS} from '../../src/features/checkout/street-address.mjs';
import {proofProblems} from '../../src/features/catalog/proof-rules.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-133: calle principal, número y calle secundaria se guardan en una línea y se vuelven a separar', () => {
    assert.equal(composeStreet({mainStreet: ' Av. Amazonas ', streetNumber: 'N34-12', crossStreet: 'Av.  República'}), 'Av. Amazonas N34-12 y Av. República');
    assert.equal(composeStreet({mainStreet: 'Juan Montalvo', streetNumber: '', crossStreet: 'Sucre'}), 'Juan Montalvo y Sucre');
    assert.equal(composeStreet({mainStreet: 'Vía a Pelileo km 5'}), 'Vía a Pelileo km 5');
    for (const line of ['Av. Amazonas N34-12 y Av. República', 'Calle Bolívar S/N y Sucre', 'Av. 12 de Octubre 1234 y Roca', 'Juan Montalvo y Sucre', 'Vía a Pelileo km 5']) {
        assert.equal(composeStreet(splitStreet(line)), line, line);
    }
    assert.deepEqual(splitStreet('Av. Amazonas N34-12 y Av. República'), {mainStreet: 'Av. Amazonas', streetNumber: 'N34-12', crossStreet: 'Av. República'});
    assert.ok(STREET_LIMITS.mainStreet + STREET_LIMITS.streetNumber + STREET_LIMITS.crossStreet + 4 <= 255, 'cabe en streetLine1 de Vendure');
    const form = read('features/checkout/routes/steps/address-form.tsx');
    for (const field of ['mainStreet', 'streetNumber', 'crossStreet']) assert.match(form, new RegExp(`register\\('${field}'`), field);
    assert.doesNotMatch(form, /register\('streetLine1'/, 'ya no hay un solo campo de calle');
    const step = read('features/checkout/routes/steps/shipping-address-step.tsx');
    assert.match(step, /createCustomerAddress\(toAddressInput\(data\)\)/);
    assert.match(step, /setShippingAddress\(toAddressInput\(data\), useSameForBilling\)/);
    assert.match(step, /\.\.\.splitStreet\(order\.shippingAddress\.streetLine1\)/);
});

test('ECOMM-133: la revisión queda con el visto al pasar al paso 5', () => {
    const flow = read('features/checkout/routes/checkout-flow.tsx');
    assert.match(flow, /completedSteps\.has\('review'\) \? <Check className="size-4" aria-hidden="true"\/> : getStepNumber\('review'\)/);
    assert.match(flow, /setCompletedSteps\(prev => new Set\(\[\.\.\.prev, 'review'\]\)\);\s*setCurrentStep\('pay'\);/);
});

test('ECOMM-133: «Copiar todo» copia la cuenta completa con el importe y el código', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /text=\{t\("copyAll"\)\}/);
    for (const label of ['bankName', 'accountType', 'accountNumber', 'accountHolder', 'accountHolderId', 'transferAmount', 'transferReference']) {
        assert.match(panel, new RegExp(`\\$\\{t\\("${label}"\\)\\}: `), label);
    }
    assert.match(panel, /\]\.join\("\\n"\)/);
});

test('ECOMM-133: el comprobante marca los campos obligatorios y muestra cada error junto a su campo', () => {
    assert.deepEqual(proofProblems(null), ['file', 'reference', 'institution']);
    assert.deepEqual(proofProblems({file: 'data:', reference: ' 12 ', institution: 'Banco Pichincha'}), ['reference']);
    assert.deepEqual(proofProblems({file: '', reference: 'REF-123', institution: 'BP'}), ['file', 'institution']);
    assert.deepEqual(proofProblems({file: 'data:', reference: 'REF-123', institution: 'Banco Pichincha'}), []);
    const upload = read('features/catalog/proof-upload.tsx');
    for (const [field, message] of [['reference', 'referenceRequired'], ['institution', 'bankRequired']]) {
        assert.match(upload, new RegExp(`aria-invalid=\\{errors\\.${field} \\|\\| undefined\\}`), field);
        assert.match(upload, new RegExp(`\\{errors\\.${field} && <p id=\\{\`\\$\\{id\\}-${field}-error\`\\}[^>]*>\\{t\\("${message}"\\)\\}`), message);
    }
    assert.equal((upload.match(/required\n\s+aria-required="true"/g) ?? []).length, 2);
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /errors=\{fieldErrors\}/);
    assert.match(panel, /<Button type="button" onClick=\{send\} disabled=\{busy\}>/, 'se puede pulsar sin archivo para ver qué falta');
    assert.doesNotMatch(panel, /t\("proofRequired"\)/, 'ya no hay un mensaje general arriba del bloque');
    for (const locale of ['es', 'en', 'de']) {
        const {Catalog} = JSON.parse(read(`features/catalog/messages/${locale}.json`));
        for (const key of ['proofRequiredHint', 'proofFileRequired', 'referenceRequired', 'bankRequired']) assert.ok(Catalog[key], `${locale}.${key}`);
    }
});

test('ECOMM-133: «todos los talleres» solo con varios talleres', () => {
    assert.match(read('features/checkout/routes/steps/manual-payment-panel.tsx'), /\{items\.length > 1 && <p>\{allPaid \? t\("allPaid"\) : t\("allProofsSent"\)\}<\/p>\}/);
});
