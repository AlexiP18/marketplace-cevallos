import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-152: con la contraseña correcta y 3 strikes, la tienda explica que la cuenta está bloqueada', () => {
    assert.match(read('features/authentication/graphql.ts'), /\.\.\. on InvalidCredentialsError \{\s*authenticationError\s*\}/);
    const action = read('features/authentication/routes/sign-in/actions.ts');
    assert.match(action, /loginResult\.authenticationError === CUSTOMER_BLOCKED_CODE\) \{\s*return \{ error: t\('accountBlocked'\) \};/);
    assert.match(read('features/account/reputation.ts'), /export const CUSTOMER_BLOCKED_CODE = 'CUSTOMER_BLOCKED';/);
    assert.match(readFileSync(new URL('../../../server/src/plugins/reputation/reputation-rules.ts', import.meta.url), 'utf8'), /export const CUSTOMER_BLOCKED_CODE = 'CUSTOMER_BLOCKED';/, 'el mismo código que el servidor');
    for (const locale of ['es', 'en', 'de']) {
        const {Errors} = JSON.parse(read(`platform/i18n/messages/${locale}.json`));
        assert.match(Errors.accountBlocked, /GAD Cevallos/, locale);
    }
});

test('ECOMM-152: Mi cuenta → Reputación con el medidor, el estado y el historial', () => {
    assert.match(read('features/account/routes/layout.tsx'), /\{href: '\/account\/reputation', labelKey: 'reputation', icon: 'ShieldCheck'\}/);
    assert.match(read('features/account/components/account-nav-links.tsx'), /ShieldCheck,\n\};/);
    assert.match(read('app/[locale]/account/reputation/page.tsx'), /features\/account\/routes\/reputation\/page/);
    const page = read('features/account/routes/reputation/page.tsx');
    assert.match(page, /t\('reputationMeter', \{active: level\.active, max: level\.max\}\)/, 'el medidor dice cuántos strikes hay, no solo el color');
    assert.match(page, /t\('reputationFrom', \{workshop: strike\.workshopName\}\)/);
    assert.match(page, /role=\{level\.blocked \? 'alert' : undefined\}/);
    const keys = ['reputation', 'reputationPageTitle', 'reputationIntro', 'reputationMeter', 'reputationClean', 'reputationRemaining', 'reputationLastOne', 'reputationBlocked',
        'reputationHistory', 'reputationEmpty', 'reputationOrder', 'reputationFrom', 'reputationStatusACTIVE', 'reputationStatusANNULLED', 'reputationStatusRESOLVED', 'reputationClosed', 'reputationHelp'];
    for (const locale of ['es', 'en', 'de']) {
        const {Account} = JSON.parse(read(`features/account/messages/${locale}.json`));
        for (const key of keys) assert.ok(Account[key], `${locale}.${key}`);
    }
});

test('ECOMM-152: el mensaje principal según los strikes vigentes', async () => {
    const source = read('features/account/reputation.ts');
    const body = source.slice(source.indexOf('export function reputationMessageKey'));
    const fn = new Function(`return function reputationMessageKey(level) ${body.slice(body.indexOf('{'), body.lastIndexOf('}') + 1)}`)();
    assert.equal(fn({active: 0, max: 3, blocked: false}), 'reputationClean');
    assert.equal(fn({active: 1, max: 3, blocked: false}), 'reputationRemaining');
    assert.equal(fn({active: 2, max: 3, blocked: false}), 'reputationLastOne');
    assert.equal(fn({active: 3, max: 3, blocked: true}), 'reputationBlocked');
});
