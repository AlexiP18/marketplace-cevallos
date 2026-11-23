import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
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
    const link = read('site/navigation/navbar/header-nav-link.tsx');
    assert.match(link, /hover:bg-white\/10 hover:text-white/);
    assert.match(link, /aria-\[current=page\]:text-amber-200/);
    assert.doesNotMatch(read('site/navigation/navbar/navbar-link.tsx'), /navigationMenuTriggerStyle/);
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

test('una sesión vencida no rompe la página: se trata como «sin sesión»', () => {
    const customer = read('features/account/customer.ts');
    assert.match(customer, /status: 40\[13\]/);
    assert.match(read('features/products/components/product-info.tsx'), /invalidateQueries\(\{queryKey: \['catalog-cart'\]\}\)/);
});
