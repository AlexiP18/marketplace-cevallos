import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {authErrorKey, isProfileLockedError} from '../../src/features/account/auth-errors.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));
const load = async path => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(read(path), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);

test('ECOMM-170: al restablecer la contraseña se cierra la sesión y se va a «Ingresar»', () => {
    const action = read('features/authentication/routes/reset-password/actions.ts');
    assert.doesNotMatch(action, /setAuthToken/);
    assert.match(action, /mutate\(LogoutMutation, \{\}, \{token: result\.token\}\)/);
    assert.match(action, /redirect\(\{href: '\/sign-in\?reset=1', locale\}\)/);
    assert.match(read('features/authentication/routes/sign-in/page.tsx'), /passwordReset=\{resolvedParams\?\.reset === '1'\}/);
    assert.match(read('features/authentication/routes/sign-in/login-form.tsx'), /\{passwordReset && <BoxDone data-password-reset>\{t\('passwordResetDone'\)\}<\/BoxDone>\}/);
    assert.match(read('features/authentication/box-label.tsx'), /export function BoxDone\(\{children, \.\.\.props\}: ComponentProps<'p'>\) \{\n    return <p role="status"/, 'el aviso se anuncia como estado');
    for (const locale of ['es', 'en', 'de']) assert.ok(json(`features/authentication/messages/${locale}.json`).Auth.passwordResetDone, locale);
});

test('ECOMM-170: los errores de contraseña y correo se muestran en el idioma de la tienda', () => {
    assert.equal(authErrorKey('INVALID_CREDENTIALS_ERROR'), 'currentPasswordInvalid');
    assert.equal(authErrorKey('PASSWORD_RESET_TOKEN_EXPIRED_ERROR'), 'resetTokenExpired');
    assert.equal(authErrorKey('ALGO_NUEVO'), 'unexpectedError');
    assert.equal(isProfileLockedError('Tienes una compra en proceso. Podrás…'), true);
    const actions = read('features/account/routes/profile/actions.ts');
    assert.equal((actions.match(/t\(authErrorKey\(updateResult\.errorCode\)\)/g) ?? []).length, 2, 'contraseña y correo');
    assert.doesNotMatch(actions, /return \{error: updateResult\.message\}/);
    assert.equal(json('platform/i18n/messages/es.json').Errors.currentPasswordInvalid.startsWith('La contraseña actual no es correcta'), true);
});

test('ECOMM-170: con una compra en proceso el perfil se bloquea y lo explica', () => {
    const page = read('features/account/routes/profile/page.tsx');
    assert.match(page, /query\(PurchaseInProgressQuery, \{\}, \{useAuthToken: true\}\)/);
    assert.match(page, /<EditProfileForm customer=\{customer\} contact=\{contact\} locked=\{locked\} \/>/);
    assert.match(page, /<EditEmailForm currentEmail=\{customer\?\.emailAddress \|\| ''\} locked=\{locked\} \/>/);
    assert.match(page, /<ChangePasswordForm \/>/, 'la contraseña sigue libre');
    for (const form of ['edit-profile-form', 'edit-email-form']) assert.match(read(`features/account/routes/profile/${form}.tsx`), /<fieldset disabled=\{locked\}/, form);
});

test('ECOMM-170: el filtro de /search sigue al encabezado visible y la ficha ya no repite la tabla de tallas', () => {
    assert.match(read('features/search/filter-panel.tsx'), /lg:sticky lg:self-start [^"]*search-filter-panel/);
    assert.doesNotMatch(read('features/search/filter-panel.tsx'), /lg:top-40/);
    assert.match(read('app/[locale]/globals.css'), /\.search-filter-panel \{ top: calc\(var\(--header-offset, 9rem\) \+ 1\.25rem\); max-height: calc\(100svh - var\(--header-offset, 9rem\) - 2\.5rem\);/);
    assert.doesNotMatch(read('features/products/size-guide-panel.tsx'), /sizeChartReferenceShow/);
});

test('ECOMM-171: la ficha consulta el stock al momento y explica el stock insuficiente', async () => {
    const {withLiveStock} = await load('features/products/product-options.ts');
    const cached = [{id: '323', stockLevel: 'IN_STOCK'}, {id: '324', stockLevel: 'IN_STOCK'}, {id: '999', stockLevel: 'IN_STOCK'}];
    assert.deepEqual(withLiveStock(cached, [{id: '323', stockLevel: 'OUT_OF_STOCK'}, {id: '324', stockLevel: 'LOW_STOCK'}]).map(v => v.stockLevel), ['OUT_OF_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']);
    assert.equal(withLiveStock(cached, null), cached, 'sin consulta se deja la caché');
    const page = read('features/products/routes/page.tsx');
    assert.match(page, /Promise\.all\(\[getProductData\(slug, currencyCode, locale\), getLiveStock\(slug\)\]\)/);
    // ECOMM-233: las dos funciones se movieron a `product-data.ts` para que el panel de la tarjeta las reutilice.
    const data = read('features/products/product-data.ts');
    const live = data.slice(data.indexOf('async function getLiveStock'), data.indexOf('/** `saleableQuantity`'));
    assert.match(live, /query\(GetProductStockQuery, \{slug\}\)/);
    assert.doesNotMatch(live, /use cache/);
    assert.match(read('features/cart/cart-error.ts'), /INSUFFICIENT_STOCK_ERROR \? t\('insufficientStock'\)/);
    assert.match(read('features/products/components/product-info.tsx'), /if \('soldOut' in result && result\.soldOut\) router\.refresh\(\);/);
});

test('ECOMM-172: «Mis pedidos» muestra el estado según los talleres', () => {
    const page = read('features/account/routes/orders/page.tsx');
    assert.match(page, /query\(GetOrderStatesQuery, \{options\}, \{useAuthToken: true\}\)\.catch\(\(\) => null\)/);
    assert.equal((page.match(/<OrderStatusBadge state=\{states\.get\(String\(order\.id\)\)\?\.state \?\? order\.state\} workshops=\{states\.get\(String\(order\.id\)\)\}\/>/g) ?? []).length, 2);
    const badge = read('features/orders/order-status-badge.tsx');
    assert.match(badge, /state === 'Cancelled' \? t\('voidedAllWorkshops'\) : t\('someWorkshopsCancelled'/);
});

test('ECOMM-173: el cliente reclama al taller desde «Reputación» y desde el comprobante rechazado', async () => {
    const page = read('features/account/routes/reputation/page.tsx');
    assert.match(page, /<ClaimDialog categories=\{categories\} orderCode=\{strike\.orderCode\} category="STRIKE_INJUSTO"/);
    assert.match(page, /defaultOpen=\{Boolean\(claimOrder\)\}/);
    assert.match(read('features/orders/order-progress.tsx'), /href=\{`\/account\/reputation\?reclamo=\$\{encodeURIComponent\(item\.orderCode\)\}&motivo=PAGO_RECHAZADO`\}/);
    const dialog = read('features/account/routes/reputation/claim-dialog.tsx');
    assert.match(dialog, /t\('claimRequestStrike'\)/);
    const source = read('features/account/reputation.ts');
    const body = source.slice(source.indexOf('export function reputationMessageKey'));
    const transpiled = ts.transpileModule(body, {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText;
    const reputationMessageKey = new Function(`${transpiled.replace('export ', '')}; return reputationMessageKey;`)();
    assert.equal(reputationMessageKey({active: 1, max: 3, blocked: true, suspended: true}), 'reputationSuspended');
    assert.equal(reputationMessageKey({active: 3, max: 3, blocked: true}), 'reputationBlocked');
    assert.match(read('features/authentication/routes/sign-in/actions.ts'), /CUSTOMER_SUSPENDED_CODE\) \{\n\s+return fail\('accountSuspended'\);/);
});
