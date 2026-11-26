// ECOMM-134: registro privado para Cevallos, identificador, dirección por calles, cuenta única y consentimientos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {sanitizeSlugInput} from '../../src/features/seller/registration/slug.ts';
import {composeStreet} from '../../src/lib/street-address.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const locales = ['es', 'en', 'de'];

test('ECOMM-134: el identificador solo admite minúsculas, números y guiones mientras se escribe', () => {
    assert.equal(sanitizeSlugInput('Calzados Los Ándes'), 'calzados-los-andes');
    assert.equal(sanitizeSlugInput('mi_tienda!!  2026'), 'mi-tienda-2026');
    assert.equal(sanitizeSlugInput('--hola--mundo'), 'hola-mundo');
    assert.equal(sanitizeSlugInput('taller-'), 'taller-', 'el guion final se conserva para seguir escribiendo');
    assert.equal(sanitizeSlugInput('ñandú@#$/'), 'nandu');
    assert.equal(sanitizeSlugInput('a'.repeat(80)).length, 60);
    assert.match(read('features/seller/registration/steps/business-step.tsx'), /onChange=\{\(e\) => field\.onChange\(sanitizeSlugInput\(e\.target\.value\)\)\}/);
});

test('ECOMM-134: la dirección del taller se escribe en tres campos y se guarda unida', () => {
    const step = read('features/seller/registration/steps/business-step.tsx');
    for (const field of ['addressMain', 'addressNumber', 'addressCross']) assert.match(step, new RegExp(`name="${field}"`), field);
    assert.doesNotMatch(step, /name="address"/);
    assert.match(read('features/seller/seller-registration-form.tsx'), /address: composeStreet\(\{ mainStreet: data\.addressMain, streetNumber: data\.addressNumber, crossStreet: data\.addressCross \}\)/);
    assert.equal(composeStreet({mainStreet: 'Av. Cevallos', streetNumber: '12-45', crossStreet: 'Montalvo'}), 'Av. Cevallos 12-45 y Montalvo');
});

test('ECOMM-134: aviso de registro privado para Cevallos, fijo y en un modal por sesión', () => {
    const notice = read('features/seller/registration/cevallos-notice.tsx');
    assert.match(notice, /sessionStorage\.getItem\(SEEN_KEY\)/);
    assert.match(notice, /router\.push\('\/'\)/, 'quien no es de Cevallos vuelve al inicio');
    assert.match(read('features/seller/registration-page.tsx'), /<CevallosNotice \/>/);
    for (const locale of locales) {
        const {SellerRegistration} = JSON.parse(read(`features/seller/messages/${locale}.json`));
        assert.match(SellerRegistration.cevallosNoticeText, /Cevallos/, locale);
    }
});

test('ECOMM-134: la cuenta bancaria se comprueba antes de los documentos y marca su campo', () => {
    const form = read('features/seller/seller-registration-form.tsx');
    assert.ok(form.indexOf('await takenBankAccounts(') < form.indexOf('setConsentOpen(true)'), 'antes de abrir los modales');
    assert.match(form, /form\.setError\(index === 0 \? 'primaryAccountNumber' : 'secondaryAccountNumber', \{ message: t\('bankAccountTaken'\) \}/);
    assert.match(read('features/seller/actions.ts'), /sellerBankAccountAvailable\(bankName:\$bankName,accountNumber:\$accountNumber\)/);
});

test('ECOMM-134: tres modales en orden, con casilla tras leer, paginado y sin cierre accidental', () => {
    const flow = read('features/seller/registration/consent-flow.tsx');
    assert.match(flow, /onOpenChange=\{\(\) => \{ \/\* solo se cierra aceptando o con «No acepto» \*\/ \}\}/);
    assert.match(flow, /const canCheck = lastPage && reachedEnd;/, 'la casilla espera a la última página leída');
    assert.match(flow, /disabled=\{!canCheck\}/);
    assert.match(flow, /if \(value\) next\[document\.code\] = new Date\(\)\.toISOString\(\);/, 'hora en que se marcó la casilla');
    assert.match(flow, /onAccepted\(documents\.map\(item => \(\{ code: item\.code, version: item\.version, hash: item\.hash, accepted: true, acceptedAt: acceptedAt\[item\.code\] \}\)\)\)/);
    assert.match(flow, /consentPage/);
    assert.match(flow, /\{confirmDecline \? \(/, '«No acepto» pide confirmación');
    const form = read('features/seller/seller-registration-form.tsx');
    assert.match(form, /form\.reset\(DEFAULT_VALUES\);\s*setCurrentStep\(1\);\s*router\.replace\('\/'\);/, 'al rechazar se borran los datos y se vuelve al inicio');
    assert.match(form, /consents,\n\s*\};/, 'el registro envía las aceptaciones');
    for (const locale of locales) {
        const {SellerRegistration} = JSON.parse(read(`features/seller/messages/${locale}.json`));
        for (const key of ['consentStep', 'consentPage', 'consentDecline', 'consentFinish', 'consentDeclineWarning', 'consentDeclineConfirm', 'consentReadToEnd', 'bankAccountTaken', 'addressMainLabel']) assert.ok(SellerRegistration[key], `${locale}.${key}`);
    }
});

test('ECOMM-134: la evidencia registra al solicitante, no al servidor de la tienda', () => {
    const actions = read('features/seller/actions.ts');
    assert.match(actions, /incoming\.get\('x-forwarded-for'\)\?\.split\(','\)\.map\(part => part\.trim\(\)\)\.filter\(Boolean\)\.at\(-1\)/, 'solo la IP que agregó nginx');
    assert.match(actions, /'User-Agent': agent\.slice\(0, 500\)/);
    // ECOMM-136: la pantalla final ya no muestra la constancia; la evidencia queda en el servidor y la ve el superadministrador.
    assert.doesNotMatch(read('features/seller/pending-approval-card.tsx'), /data-consent-receipts|consentReceipts/);
    assert.doesNotMatch(read('features/seller/graphql.ts'), /evidenceHash/);
});

test('ECOMM-134: política de tratamiento de datos pública y textos mostrados como datos', () => {
    assert.ok(existsSync(new URL('../../src/app/[locale]/tratamiento-de-datos/page.tsx', import.meta.url)));
    assert.match(read('features/legal/routes/data-policy-page.tsx'), /getLegalDocument\('PERSONAL_DATA_POLICY'\)/);
    const view = read('features/legal/legal-document-view.tsx');
    assert.doesNotMatch(view, /dangerouslySetInnerHTML/);
    assert.match(view, /if \(!block\.href\.startsWith\('\/'\) \|\| block\.href\.startsWith\('\/\/'\)\) return null;/, 'solo enlaces internos');
    assert.match(read('site/footer.tsx'), /href="\/tratamiento-de-datos"/);
    for (const locale of locales) assert.ok(JSON.parse(read(`features/legal/messages/${locale}.json`)).Legal.policyTitle, locale);
});
