import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

// ECOMM-110: el middleware de next-intl añadía cabeceras `Link` de idiomas que se acumulaban en la caché de páginas.
test('el middleware de idiomas no añade cabeceras Link', () => {
    assert.match(read('platform/i18n/routing.ts'), /alternateLinks: false,/);
});

test('los idiomas alternativos siguen declarados en los metadatos', () => {
    for (const file of ['site/locale-layout.tsx', 'site/home/retail-page.tsx', 'features/products/routes/page.tsx', 'features/collections/routes/page.tsx']) {
        assert.match(read(file), /alternates: \{[\s\S]{0,400}languages/, file);
    }
});

test('la portada declara x-default y una canónica por idioma', () => {
    const home = read('site/home/retail-page.tsx');
    assert.match(home, /'x-default': buildCanonicalUrl\('\/'\)/);
    assert.match(home, /canonical: buildCanonicalUrl\(`\/\$\{locale\}`\)/);
});
