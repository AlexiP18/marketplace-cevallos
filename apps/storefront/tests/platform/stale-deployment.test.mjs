import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

/** Carga stale-deployment.ts con sus dependencias de React, next-intl y Next sustituidas por dobles de prueba. */
async function loadHelper() {
    const source = read('platform/stale-deployment.ts')
        .replace("'use client';", '')
        .replace(/^import .*$/gm, '')
        + '\nfunction useCallback(fn) { return fn; }\n'
        + 'function unstable_isUnrecognizedActionError(error) { return error?.name === "UnrecognizedActionError"; }\n';
    const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
    return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

function fakeWindow(guarded = true) {
    const store = new Map();
    const calls = {reloads: 0, notices: 0};
    globalThis.window = {
        sessionStorage: {getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value)},
        // Como `StaleDeploymentGuard`: abre el modal y cancela el evento.
        dispatchEvent: () => { calls.notices++; return !guarded; },
        location: {reload: () => { calls.reloads++; }},
    };
    return calls;
}

test('una acción de un build anterior avisa en un modal y recarga una sola vez (ECOMM-106, ECOMM-181)', async () => {
    const helper = await loadHelper();
    const calls = fakeWindow();
    const stale = Object.assign(new Error('Server Action "40b8…" was not found on the server.'), {name: 'UnrecognizedActionError'});
    assert.equal(helper.isStaleDeploymentError(stale), true);
    assert.equal(helper.isStaleDeploymentError(new Error('Otro error')), false);

    const handleStale = helper.useStaleDeploymentHandler();
    assert.equal(handleStale(new Error('Otro error')), false, 'los demás errores siguen su curso');
    assert.equal(handleStale(stale), true);
    assert.deepEqual([calls.reloads, calls.notices], [0, 1], 'el modal no recarga por su cuenta');
    assert.equal(helper.reloadForNewVersion(), true, 'botón «Recargar página»');
    assert.equal(handleStale(stale), false, 'no recarga en bucle si el error persiste');
    assert.deepEqual([calls.reloads, calls.notices], [1, 1]);
});

test('ECOMM-181: si nadie muestra el modal, recarga', async () => {
    const helper = await loadHelper();
    const calls = fakeWindow(false);
    assert.equal(helper.announceNewVersion(), true);
    assert.equal(calls.reloads, 1);
});

test('sin sessionStorage tampoco recarga en bucle: la marca queda en window.name', async () => {
    const helper = await loadHelper();
    const calls = {reloads: 0};
    const blocked = () => { throw new Error('SecurityError: storage bloqueado'); };
    globalThis.window = {
        name: 'otro-dato',
        sessionStorage: {getItem: blocked, setItem: blocked},
        location: {reload: () => { calls.reloads++; }},
    };
    assert.equal(helper.reloadForNewVersion(), true);
    assert.match(window.name, /^otro-dato calzarte-version-reload:\d+$/, 'conserva el resto de window.name');
    assert.equal(helper.reloadForNewVersion(), false, 'tras la recarga, el mismo error no vuelve a recargar');
    assert.equal(calls.reloads, 1);
});

test('si sessionStorage se lee pero no admite escrituras, tampoco recarga en bucle', async () => {
    const helper = await loadHelper();
    const calls = {reloads: 0};
    globalThis.window = {
        name: '',
        sessionStorage: {getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }},
        location: {reload: () => { calls.reloads++; }},
    };
    assert.equal(helper.reloadForNewVersion(), true);
    assert.equal(helper.reloadForNewVersion(), false, 'lee también la marca de window.name');
    assert.equal(calls.reloads, 1);
});

test('direcciones, checkout y la red de seguridad usan el manejo de versión nueva', () => {
    const addresses = read('features/account/routes/addresses/addresses-client.tsx');
    assert.equal((addresses.match(/if \(handleStale\(error\)\) return;/g) || []).length, 4);
    assert.doesNotMatch(addresses, /Error saving address: \$\{/, 'mensajes traducidos, no en inglés fijo');
    assert.match(addresses, /t\('addressSaveError'\)/);
    for (const step of ['shipping-address-step', 'contact-step', 'delivery-step', 'review-step', 'manual-payment-panel']) {
        assert.match(read(`features/checkout/routes/steps/${step}.tsx`), /if \(handleStale\((error|err|cause)\)\) return;/, step);
    }
    assert.match(read('site/locale-layout.tsx'), /<StaleDeploymentGuard \/>/);
    const guard = read('platform/stale-deployment-guard.tsx');
    assert.match(guard, /addEventListener\('unhandledrejection'/);
    assert.match(guard, /addEventListener\(NEW_VERSION_EVENT/);
    assert.match(guard, /<Dialog open=\{open\} disablePointerDismissal>/);
    assert.match(read('app/[locale]/error.tsx'), /^'use client';\n\nexport \{default\} from '@\/site\/locale-error';/, 'Next exige un componente cliente');
    const boundary = read('site/locale-error.tsx');
    assert.match(boundary, /isStaleDeploymentError\(error\)/);
    assert.match(boundary, /reset\(\)/);
    for (const locale of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`platform/i18n/messages/${locale}.json`));
        assert.ok(messages.Errors.newVersion && messages.Errors.newVersionTitle && messages.Errors.newVersionBody && messages.Errors.newVersionReload && messages.Errors.pageError && messages.Errors.retry, locale);
    }
});
