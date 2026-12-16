import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('la tarjeta avisa cuántos pares quedan con las existencias al momento, sin frenar la lista (ECOMM-233)', () => {
    const data = read('features/products/product-data.ts');
    const stock = data.slice(data.indexOf('const ProductCardStockQuery'));
    assert.match(stock, /products\(options: \{filter: \{id: \{in: \$ids\}\}, take: \$take\}\)/, 'una sola consulta por lista');
    assert.match(stock, /saleableQuantity/);
    assert.doesNotMatch(stock, /use cache/, 'existencias al momento');
    assert.match(stock, /\} catch \{\n        return \{\};/, 'si falla, la tarjeta se queda con lo del buscador');
    // Las listas pasan la promesa sin esperarla; la tarjeta la lee dentro de `Suspense`.
    const grid = read('features/products/product-grid.tsx');
    assert.match(grid, /const stock = getProductCardStock\(productIds\);/);
    assert.match(grid, /stock=\{stock\}\/>/);
    assert.match(read('features/products/featured-products.tsx'), /stock=\{getProductCardStock\(productIds\)\}/);
    assert.match(read('features/products/components/related-products.tsx'), /stock=\{getProductCardStock\(/);
    const buy = read('features/products/components/product-card-buy.tsx');
    assert.match(buy, /<Suspense fallback=\{indexed\}><LiveStock stock=\{stock\}/);
    assert.match(buy, /export const FEW_PAIRS = 5;/, 'mismo umbral que la ficha');
    assert.match(read('features/products/order-quantity.ts'), /remaining <= 5/);
    assert.match(buy, /pairs <= 0 \? 'out-of-stock' : pairs <= FEW_PAIRS \? 'low-stock' : 'in-stock'/);
    assert.match(buy, /t\('fewLeft', \{count: pairs\}\)/);
    // Ícono y texto, nunca solo color.
    assert.match(read('components/ui/product-card.tsx'), /'low-stock': \{icon: TriangleAlert, className: 'text-amber-700 dark:text-amber-400'\}/);
});

test('«Elegir talla» carga las variantes al abrir el panel y usa las reglas de la ficha', () => {
    const action = read('features/products/quick-add.ts');
    assert.match(action, /^'use server';/);
    assert.match(action, /getLocale\(\)/, 'una acción no tiene los parámetros de la ruta');
    assert.match(action, /Promise\.all\(\[getProductData\(slug, currencyCode, locale\), getLiveStock\(slug\)\]\)/);
    assert.match(action, /variants: withLiveStock\(cached\.variants, liveStock\)/);
    assert.match(action, /getDisplayOptionGroups\(product\)/, 'sin opciones fantasma y tallas ordenadas');
    const buy = read('features/products/components/product-card-buy.tsx');
    assert.match(buy, /useQuery\(\{queryKey: \['quick-add', slug\], queryFn: \(\) => getQuickAddProduct\(slug\), enabled: open/, 'solo al abrir');
    assert.match(buy, /getSelectableOptionIds\(product\.variants, product\.optionGroups, selected\)/);
    assert.match(buy, /filter\(group => group\.options\.length === 1\)/, 'las características con una sola opción ya están elegidas');
    assert.match(buy, /orderLimit\(variant\?\.saleableQuantity, inCart\)/, 'descuenta lo que ya está en el carrito');
    assert.match(buy, /t\('cartHasAll', \{count: inCart\}\)/);
    assert.match(buy, /const result = await addToCart\(variant\.id, 1\);/);
    assert.match(buy, /if \(!result\.success && result\.requiresLogin\) \{\n                onLoginRequired\(\);/);
    assert.match(buy, /toast\.warning\(t\('limitedTitle'/);
    assert.match(buy, /if \(result\.soldOut\) void queryClient\.invalidateQueries\(\{queryKey: \['quick-add', slug\]\}\);/);
    assert.match(buy, /href=\{detailQuery \? `\/product\/\$\{slug\}\?\$\{detailQuery\}` : `\/product\/\$\{slug\}`\}/, 'la ficha abre con la combinación elegida');
});

test('el panel es accesible: radios reales, 44 px táctiles y cargar no es deshabilitar', () => {
    const chips = read('components/ui/product-card.tsx');
    assert.match(chips, /<fieldset className="flex min-w-0 flex-col gap-2">/);
    assert.match(chips, /<input type="radio" name=\{name\}/);
    assert.match(chips, /disabled=\{!option\.available\}/);
    assert.match(chips, /aria-label=\{option\.available \? option\.label : unavailableLabel\(option\.label\)\}/);
    assert.match(chips, /pointer-coarse:h-11 pointer-coarse:min-w-11/);
    assert.match(chips, /has-\[:focus-visible\]:outline-2/);
    assert.match(chips, /!option\.available && 'text-muted-foreground line-through/, 'agotada: tachada, no solo color');
    const buy = read('features/products/components/product-card-buy.tsx');
    assert.match(buy, /disabled=\{!canAdd && !isPending\} aria-busy=\{isPending \|\| undefined\}/);
    assert.doesNotMatch(buy, /useTransition\(|animate-spin|setInterval/, 'sin transición pendiente ni bucles');
    assert.match(buy, /<span role="status" className="sr-only">/);
    assert.match(buy, /<p role="alert" className="text-xs text-destructive">\{error\}<\/p>/);
    for (const lang of ['es', 'en', 'de']) {
        const product = JSON.parse(read(`features/products/messages/${lang}.json`)).Product;
        for (const key of ['chooseSize', 'quickAddHint', 'quickAddLoading', 'quickAddLoadError', 'retry', 'optionSoldOut', 'chooseGroup', 'quickAddDetails', 'fewLeft']) {
            assert.ok(product[key], `${lang} ${key}`);
        }
        assert.match(product.optionSoldOut, /\{option\}/);
        assert.match(product.chooseGroup, /\{group\}/);
    }
});
