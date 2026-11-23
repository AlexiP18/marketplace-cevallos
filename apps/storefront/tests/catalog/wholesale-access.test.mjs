import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {hasRegisteredRuc} from '../../src/features/catalog/wholesale-rules.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const idCode = ts.transpileModule(read('lib/ecuador-id.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
const {validateEcuadorId} = await import(`data:text/javascript;base64,${Buffer.from(idCode).toString('base64')}`);

test('Mayorista B2B solo con un RUC válido registrado (ECOMM-117)', () => {
    assert.equal(hasRegisteredRuc('1850426212001', validateEcuadorId), true, 'RUC de persona natural');
    assert.equal(hasRegisteredRuc('1850426212', validateEcuadorId), false, 'una cédula no basta');
    assert.equal(hasRegisteredRuc('', validateEcuadorId), false);
    assert.equal(hasRegisteredRuc('1850426212000', validateEcuadorId), false, 'establecimiento 000 inválido');
    const home = read('site/home/page.tsx');
    assert.match(home, /if \(wantsWholesale && access === 'allowed'\) return <WholesaleCatalog/);
    assert.match(home, /\{access === 'allowed' && <div className="container mx-auto px-4 py-4"><Suspense><PurchaseModeSwitch\/>/);
    assert.match(home, /<WholesaleUnavailable access=\{access\}\/>/);
    // Revisión de la MR: la acción que refresca el catálogo exige lo mismo; /storefront/catalogo reexporta esta página.
    assert.match(read('features/catalog/actions.ts'), /if \(\(await wholesaleAccess\(\)\) !== "allowed"\) throw new Error/);
    assert.match(read('app/[locale]/storefront/catalogo/page.tsx'), /export \{default, generateMetadata\} from '@\/site\/home\/page';/);
});

test('en B2B el buscador va en el encabezado con su color y las tallas van de menor a mayor', () => {
    const search = read('features/search/search-input.tsx');
    assert.match(search, /const wholesale = useWholesaleCatalogActive\(\) && searchParams\.get\('modo'\) === 'b2b';/, 'sin RUC, ?modo=b2b no cambia el buscador');
    assert.match(read('features/catalog/store.tsx'), /useMarkWholesaleCatalog\(\);/);
    assert.match(search, /ring-2 ring-\[#C86428\]/);
    assert.doesNotMatch(read('app/[locale]/globals.css'), /\.catalog-shell\) \.marketplace-header \.header-search \{display:none\}/);
    assert.doesNotMatch(read('features/catalog/store.tsx'), /placeholder=\{t\("searchPlaceholder"\)\}/, 'sin segundo buscador en la barra del catálogo');
    const filters = read('features/catalog/components/filters.tsx');
    assert.match(filters, /const allSizes = sortSizes\(/);
    assert.match(filters, /change\("color", filters\.color === color\.value \? "" : color\.value\)/);
    assert.match(read('features/catalog/data.ts'), /footwearFilterValues\{colors\{value name hex\}\}/, 'mismos colores que al detal');
});

test('las tarjetas muestran su taller y las tallas de la ficha se ordenan', () => {
    const card = read('features/products/components/product-card.tsx');
    assert.match(card, /\{workshop && <Link href=\{`\/workshops\/\$\{workshop\.workshopSlug\}`\} className="product-card-workshop/);
    assert.match(read('features/seller/workshops/data.ts'), /productWorkshops\(productIds: \$ids\) \{ productId workshopSlug workshopName \}/);
    assert.match(read('features/products/product-grid.tsx'), /getProductWorkshops\(productIds\)/);
    assert.match(read('features/search/routes/search-term.tsx'), /<PageHero id="catalog-title"/);
});
