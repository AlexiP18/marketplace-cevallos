import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const json = path => JSON.parse(read(path));
const load = async path => import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(read(path), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);
const FORMS = {
    'sign-in/login-form.tsx': 'login',
    'forgot-password/forgot-password-form.tsx': 'requestReset',
    'register/registration-form.tsx': 'register',
};

test('ECOMM-245: los formularios de acceso se envían por POST aunque la página no haya cargado', () => {
    for (const [file, action] of Object.entries(FORMS)) {
        const form = read(`features/authentication/routes/${file}`);
        assert.match(form, new RegExp(`<form ref=\\{formRef\\} action=\\{${action}\\} onSubmit=\\{form\\.handleSubmit\\(onSubmit\\)\\} noValidate>`), file);
        assert.match(form, new RegExp(`startTransition\\(\\(\\) => ${action}\\(formData\\)\\)`), `${file}: con JavaScript, la misma acción`);
        assert.doesNotMatch(form, /method="get"/i, file);
    }
    assert.match(read('features/authentication/routes/reset-password/reset-password-form.tsx'), /<form action=\{formAction\}>/);
    assert.match(read('features/authentication/routes/register/actions.ts'), /confirmPassword/, 'sin JavaScript, el servidor compara las contraseñas');
});

test('ECOMM-245: un error antes de cargar vuelve a la página como código, nunca como texto de la dirección', async () => {
    const {EARLY_ERRORS, earlyError} = await load('features/authentication/early-errors.ts');
    assert.equal(earlyError('signIn', 'invalidCredentials'), 'invalidCredentials');
    assert.equal(earlyError('register', 'ecuadorId.verifier'), 'ecuadorId.verifier');
    for (const value of ['Tu cuenta fue bloqueada, llama al 0999999999', 'passwordsMismatch', '', undefined, ['invalidCredentials']]) {
        assert.equal(earlyError('signIn', value), undefined, `signIn ignora ${JSON.stringify(value)}`);
    }
    const messages = json('platform/i18n/messages/es.json');
    const auth = json('features/authentication/messages/es.json');
    for (const [page, codes] of Object.entries(EARLY_ERRORS)) {
        for (const code of codes) {
            const text = code === 'phoneNumberValidation' ? auth.Auth[code] : code.split('.').reduce((node, key) => node?.[key], messages.Errors);
            assert.equal(typeof text, 'string', `${page}: ${code} tiene mensaje`);
        }
    }

    const submit = read('features/authentication/early-submit.ts');
    assert.match(submit, /!\(await headers\(\)\)\.has\('next-action'\)/, 'sin la cabecera de React, el envío llegó antes de cargar');
    assert.match(submit, /if \(await sentBeforeLoad\(\)\) await backTo\(page, \{\.\.\.keep, error: code\}\);/);
    const actions = {
        'sign-in': [/const fail = \(code: EarlyError<'signIn'>\) => formError\('signIn', code, t\(code\), \{redirectTo: /, 5],
        'forgot-password': [/formError\('forgotPassword', /, 3],
        'reset-password': [/const fail = \(code: EarlyError<'resetPassword'>\) => formError\('resetPassword', code, t\(code\), \{token\}\);/, 4],
        register: [/const fail = \(code: EarlyError<'register'>, message = t\(code\)\) => formError\('register', code, message, \{redirectTo\}\);/, 7],
    };
    for (const [route, [pattern, failures]] of Object.entries(actions)) {
        const source = read(`features/authentication/routes/${route}/actions.ts`);
        assert.match(source, pattern, route);
        assert.equal((source.match(/return (fail|formError)\(/g) ?? []).length, failures, `${route}: cada error pasa por formError`);
        assert.doesNotMatch(source, /return \{\s*error:/, `${route}: ningún error se devuelve sin pasar por formError`);
    }
    assert.match(read('features/authentication/routes/forgot-password/actions.ts'), /if \(await sentBeforeLoad\(\)\) await backTo\('forgotPassword', \{sent: '1'\}\);/);

    const pages = {
        'sign-in': /earlyError\('signIn', resolvedParams\?\.error\)/,
        'forgot-password': /earlyError\('forgotPassword', params\?\.error\)/,
        'reset-password': /earlyError\('resetPassword', params\?\.error\)/,
        register: /earlyError\('register', resolvedParams\?\.error\)/,
    };
    for (const [route, pattern] of Object.entries(pages)) {
        assert.match(read(`features/authentication/routes/${route}/page.tsx`), pattern, route);
    }
    for (const file of ['sign-in/login-form.tsx', 'forgot-password/forgot-password-form.tsx', 'reset-password/reset-password-form.tsx', 'register/registration-form.tsx']) {
        assert.match(read(`features/authentication/routes/${file}`), /const error = state \? state\.error : initialError;/, `${file}: el error vuelto se ve hasta el siguiente envío`);
    }
    assert.match(read('features/authentication/routes/forgot-password/forgot-password-form.tsx'), /if \(state \? state\.success : sent\) \{/);
});

test('ECOMM-245: lo escrito antes de cargar la página se conserva', () => {
    const keep = read('lib/use-keep-typed-values.ts');
    assert.match(keep, /useLayoutEffect\(\(\) => \{/, 'antes de que se pinte la página');
    assert.match(keep, /form\.setValue\(name, value as PathValue<T, Path<T>>, \{shouldDirty: true\}\)/);
    for (const file of ['sign-in/login-form.tsx', 'forgot-password/forgot-password-form.tsx']) {
        assert.match(read(`features/authentication/routes/${file}`), /useKeepTypedValues\(form, formRef\);/, file);
    }
    assert.match(read('features/authentication/routes/register/registration-form.tsx'), /useKeepTypedValues\(form, formRef, \{phoneNumber: formatEcuadorianMobile, identificacion: formatEcuadorId\}\);/);
    const login = read('features/authentication/routes/sign-in/login-form.tsx');
    assert.match(login, /autoComplete="username"/);
    assert.match(login, /autoComplete="current-password" readOnly=\{isPending\}/, 'mientras entra, el campo se lee y no se apaga');
    assert.doesNotMatch(login, /disabled=\{isPending\}/);
});

test('ECOMM-245: «Ingresar» es una etiqueta de caja entre cajas con modelos reales', () => {
    const page = read('features/authentication/routes/sign-in/page.tsx');
    assert.match(page, /<Stockroom locale=\{locale\}>/);
    const stockroom = read('features/authentication/stockroom.tsx');
    assert.match(stockroom, /getShelfModels\(locale\)/, 'modelos del catálogo, no datos inventados');
    assert.match(stockroom, /aria-hidden="true"/, 'las cajas de alrededor son decorativas');
    assert.match(read('app/[locale]/reset-password/page.tsx'), /export \{default, generateMetadata\} from/, 'título traducido');
    assert.match(read('features/authentication/routes/reset-password/page.tsx'), /export async function generateMetadata/);
    for (const lang of ['es', 'en', 'de']) {
        const auth = json(`features/authentication/messages/${lang}.json`).Auth;
        for (const key of ['noAccount', 'welcomeBack', 'enterCredentials', 'featureFast', 'featureCheckout', 'featureSecure', 'featurePayments', 'featureEasy', 'featureReturns']) {
            assert.equal(auth[key], undefined, `${lang} Auth.${key} ya no se usa`);
        }
    }
});

test('ECOMM-245: con pantalla táctil, campos, listas y botones de 44 px', () => {
    assert.match(read('components/ui/input.tsx'), /pointer-coarse:min-h-11/);
    for (const file of ['components/ui/input.tsx', 'components/ui/textarea.tsx']) {
        assert.match(read(file), /md:pointer-fine:text-sm/, `${file}: con pantalla táctil la letra sigue en 16 px y el celular no acerca la página`);
    }
    assert.equal((read('site/navigation/navbar.tsx').match(/underline-offset-4 pointer-coarse:min-h-6/g) ?? []).length, 2, 'enlaces de la barra superior');
    assert.match(read('components/ui/select.tsx'), /pointer-coarse:min-h-11/);
    assert.match(read('components/ui/dropdown-menu.tsx'), /pointer-coarse:min-h-11/);
    assert.match(read('components/ui/breadcrumb.tsx'), /inline-flex min-h-6 items-center/, 'las migas miden 24 px o más');
    assert.match(read('features/checkout/whatsapp-pay-link.tsx'), /pointer-coarse:min-h-11/);
    const whatsapp = read('features/seller/workshops/product-whatsapp.tsx');
    assert.match(whatsapp, /<div className="@container w-full">/);
    assert.match(whatsapp, /<span className="@min-\[13\.5rem\]:hidden">/, 'en una tarjeta angosta, solo «WhatsApp» y en una línea');
    for (const lang of ['es', 'en', 'de']) {
        const workshops = json(`features/seller/messages/${lang}.json`).Workshops;
        for (const key of ['askWhatsappShort', 'quoteWhatsappShort']) assert.ok(workshops[key], `${lang} Workshops.${key}`);
    }
});

test('ECOMM-245: el carrito y el panel de tallas en el celular', () => {
    const items = read('features/cart/routes/cart-items.tsx');
    assert.match(items, /grid grid-cols-\[auto_minmax\(0,1fr\)\]/, 'la foto va al lado del nombre');
    assert.match(items, /className="size-20 rounded-xl object-contain/, 'la foto se ve completa');
    assert.match(read('features/shopping/widgets.tsx'), /className="absolute inset-0 size-full object-contain p-1"/, 'el carrito lateral no recorta la foto');
    const buy = read('features/products/components/product-card-buy.tsx');
    assert.match(buy, /collisionPadding=\{\{top: headerBottom \+ 8, right: 8, bottom: 8, left: 8\}\}/, 'el panel no tapa el encabezado');
    assert.match(read('components/ui/popover.tsx'), /collisionPadding=\{collisionPadding\}/);
});

test('ECOMM-245: la rueda del inicio y la vitrina del taller omiten los modelos sin foto', () => {
    assert.match(read('features/products/featured-products.tsx'), /if \(!product\.productAsset \|\| !photos\[index\]\) return \[\];/);
    assert.match(read('features/seller/workshops/showcase.tsx'), /const items = found\.filter\(\(_, index\) => photos\[index\]\);/);
    assert.match(read('features/products/shoe-photos.ts'), /if \(photo\) cacheLife\('max'\); else cacheLife\('minutes'\);/, 'una falla se vuelve a probar en unos minutos');
});
