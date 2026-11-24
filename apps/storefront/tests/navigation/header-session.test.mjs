import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';
import {isActiveNavPath} from '../../src/site/navigation/navbar/active-path.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('la barra marca la sección activa también en sus subpáginas (ECOMM-115)', () => {
    assert.equal(isActiveNavPath('/es/collection/hombre', '/es/collection/hombre'), true);
    assert.equal(isActiveNavPath('/collection/hombre', '/collection/hombre'), true);
    assert.equal(isActiveNavPath('/es/workshops/nike', '/es/workshops'), true);
    assert.equal(isActiveNavPath('/es/workshops', '/es/workshops/'), true);
    assert.equal(isActiveNavPath('/es/search?q=bota', '/es/search'), true);
    assert.equal(isActiveNavPath('/es/collection/mujer', '/es/collection/hombre'), false);
    assert.equal(isActiveNavPath('/es/workshopsx', '/es/workshops'), false);
    assert.equal(isActiveNavPath('/es/product/samba', '/es'), false);
    assert.equal(isActiveNavPath(null, '/es/search'), false);
});

test('el resaltado del menú no tapa el texto del encabezado oscuro', () => {
    const link = read('site/navigation/navbar/header-nav-styles.ts');
    // Revisión de la MR: el estilo vive fuera de un módulo 'use client' porque también lo usa un componente de servidor.
    assert.doesNotMatch(link, /^['"]use client['"];?$/m, 'sin la directiva de cliente');
    assert.match(read('site/navigation/navbar/header-nav-links.tsx'), /import \{headerNavLinkClass\} from '\.\/header-nav-styles';/);
    assert.match(link, /hover:bg-white\/10 hover:text-white/);
    assert.match(link, /aria-\[current=page\]:text-amber-200/);
    assert.doesNotMatch(read('site/navigation/navbar/navbar-link.tsx'), /navigationMenuTriggerStyle/);
});

test('los botones del encabezado tienen un resaltado propio, distinto del menú, y el logo es compacto', () => {
    const css = read('app/[locale]/globals.css');
    const hover = css.match(/\.marketplace-header :is\(\.header-actions, \.header-preferences, \.header-brand\) \[class\*="group\/button"\]:is\(:hover, \[aria-expanded="true"\]\) \{([^}]*)\}/);
    assert.ok(hover, 'regla de hover para los botones del encabezado');
    assert.match(hover[1], /rgb\(242 196 109/, 'pastilla ámbar, no el fondo blanco tenue del menú');
    assert.doesNotMatch(css, /button\[data-slot="button"\]\[data-variant="ghost"\]/, 'la regla anterior no coincidía con los botones');
    assert.match(read('site/navigation/navbar/header-nav-styles.ts'), /hover:bg-white\/10/);
    const navbar = read('site/navigation/navbar.tsx');
    assert.match(navbar, /header-brand/);
    assert.match(navbar, /lg:w-\[132px\]/, 'logo más pequeño junto al buscador');
    assert.doesNotMatch(navbar, /lg:w-\[164px\]/);
});

test('«Mis pedidos», favoritos y carrito dependen de la sesión (ECOMM-115)', () => {
    const navbar = read('site/navigation/navbar.tsx');
    assert.match(navbar, /<SignedInOnly><HeaderNav href="\/account\/orders"/);
    assert.match(navbar, /<Suspense><SessionSync\/><\/Suspense>/);
    assert.match(read('site/navigation/navbar/mobile-nav.tsx'), /\{signedIn && <>/);
    const widgets = read('features/shopping/widgets.tsx');
    assert.match(widgets, /useLoginRequired\('favorites'\)/);
    assert.match(widgets, /signedIn \? toggleSavedProduct/);
    const cart = read('features/catalog/cart-drawer.tsx');
    assert.match(cart, /useLoginRequired\("cart"\)/);
    assert.match(cart, /enabled: !demo && signedIn/);
    assert.match(cart, /<ProductThumbnail/);
});

test('una sesión vencida no rompe la página: se trata como «sin sesión»', async () => {
    const code = ts.transpileModule(read('platform/vendure/http-error.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
    const {VendureHttpError, isRejectedSession} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
    assert.equal(isRejectedSession(new VendureHttpError(401)), true);
    assert.equal(isRejectedSession(new VendureHttpError(403)), true);
    assert.equal(isRejectedSession(new VendureHttpError(500)), false, 'un fallo del servidor no se oculta como «sin sesión»');
    assert.equal(isRejectedSession(new Error('HTTP error! status: 401')), false);
    assert.equal(new VendureHttpError(401).message, 'HTTP error! status: 401', 'el mensaje se mantiene');
    assert.match(read('platform/vendure/api.ts'), /throw new VendureHttpError\(response\.status\)/);
    const customer = read('features/account/customer.ts');
    assert.match(customer, /if \(isRejectedSession\(error\)\) return null;/);
    assert.match(read('features/products/components/product-info.tsx'), /invalidateQueries\(\{queryKey: \['catalog-cart'\]\}\)/);
});
