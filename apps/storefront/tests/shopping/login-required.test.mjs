import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

// ECOMM-69: solo los clientes registrados compran. Vendure rechaza la compra como invitado; la tienda no toca el
// carrito sin sesión y abre el aviso para iniciar sesión.
test('las acciones de compra comprueban la sesión antes de modificar el carrito', () => {
    for (const path of ['features/products/add-to-cart.ts', 'features/catalog/actions.ts']) {
        const source = read(path);
        const guard = source.search(/if \(!\(?await getActiveCustomer\(\)\)?\)\s*\n?\s*return \{[^}]*requiresLogin: true/);
        assert.ok(guard > 0, `${path} no exige sesión`);
        assert.ok(guard < source.indexOf('await mutate('), `${path} modifica el carrito antes de comprobar la sesión`);
    }
});

test('los botones de compra abren el aviso de inicio de sesión', () => {
    for (const path of ['features/products/components/product-info.tsx', 'features/catalog/components/product-card.tsx']) {
        const source = read(path);
        assert.match(source, /useLoginRequired\((mode === "b2b" \? "quote" : "buy")?\)/, path);
        assert.match(source, /requiresLogin\)\s*\{\s*requireLogin\(\);/, path);
        assert.match(source, /\{loginDialog\}/, path);
    }
});

test('el checkout sin sesión lleva a iniciar sesión y vuelve al checkout', () => {
    assert.match(read('features/checkout/routes/page.tsx'), /if \(!customer\) return redirect\(\{href: `\/sign-in\?redirectTo=\$\{encodeURIComponent\('\/checkout'\)\}`/);
});

test('el aviso regresa a la página actual sin prefijo de idioma', () => {
    const source = read('features/authentication/login-required.tsx');
    assert.match(source, /usePathname\(\)/);
    assert.match(source, /`\/sign-in\?redirectTo=\$\{back\}`/);
    assert.match(source, /`\/register\?redirectTo=\$\{back\}`/);
});

test('en Mayorista B2B el aviso pide la sesión para cotizar, no para comprar (ECOMM-99)', () => {
    const dialog = read('features/authentication/login-required.tsx');
    assert.match(dialog, /export function useLoginRequired\(purpose: LoginPurpose = 'buy'\)/);
    assert.match(dialog, /quote: \{title: 'quoteTitle', description: 'quoteDescription'\}/);
    assert.match(dialog, /t\(TEXTS\[purpose\]\.title\)/);
    assert.match(dialog, /t\(TEXTS\[purpose\]\.description\)/);
    assert.match(read('features/catalog/components/product-card.tsx'), /useLoginRequired\(mode === "b2b" \? "quote" : "buy"\)/);
    for (const lang of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/authentication/messages/${lang}.json`)).LoginRequired;
        assert.ok(messages.quoteTitle && messages.quoteDescription, lang);
        assert.doesNotMatch(messages.quoteTitle, /comprar|buy|kaufen/i, `${lang}: el título habla de cotizar`);
    }
});

test('favoritos y carrito tienen su propio aviso de sesión (ECOMM-115)', () => {
    const dialog = read('features/authentication/login-required.tsx');
    assert.match(dialog, /favorites: \{title: 'favoritesTitle', description: 'favoritesDescription'\}/);
    assert.match(dialog, /cart: \{title: 'cartTitle', description: 'cartDescription'\}/);
    // Solo se monta abierto: lee la ruta y también está fuera de Suspense (encabezado y tarjetas).
    assert.match(dialog, /const dialog = open \? <LoginRequiredDialog open/);
    for (const lang of ['es', 'en', 'de']) {
        const messages = JSON.parse(read(`features/authentication/messages/${lang}.json`)).LoginRequired;
        for (const key of ['favoritesTitle', 'favoritesDescription', 'cartTitle', 'cartDescription']) assert.ok(messages[key], `${lang}: ${key}`);
    }
});
