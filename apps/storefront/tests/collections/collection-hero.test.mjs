import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const code = ts.transpileModule(read('features/collections/collection-facts.ts'), {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const facts = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const messages = (feature, lang) => JSON.parse(read(`features/${feature}/messages/${lang}.json`));

test('cada categoría y sus subcategorías comparten identidad (ECOMM-88)', () => {
    assert.equal(facts.categoryKey('calzado-hombre'), 'men');
    assert.equal(facts.categoryKey('hombre-botas'), 'men', 'la subcategoría usa la de su categoría');
    assert.equal(facts.categoryKey('mujer-botas-botines'), 'women');
    assert.equal(facts.categoryKey('ninos-escolares'), 'kids');
    assert.equal(facts.categoryKey('infantil-primeros-pasos'), 'baby');
    assert.equal(facts.categoryKey('calzado'), undefined);
    // ECOMM-245: el encabezado ya no lleva lema por categoría; la descripción del catálogo solo sale en colecciones
    // que no son de Hombre, Mujer, Niños ni Infantil.
    assert.match(read('features/collections/collection-hero.tsx'), /\{!key && hero\.description && <p className="mt-2">\{hero\.description\}<\/p>\}/);
});

test('el rango de tallas ordena por número e ignora valores no numéricos', () => {
    assert.deepEqual(facts.sizeRange(['38', '21', '43', '9', ' 40 ']), {min: '9', max: '43'});
    assert.deepEqual(facts.sizeRange(['36,5', '35', 'Única']), {min: '35', max: '36,5'});
    assert.deepEqual(facts.sizeRange(['38']), {min: '38', max: '38'});
    assert.equal(facts.sizeRange([]), null);
    assert.equal(facts.sizeRange(['S', 'M']), null);
});

test('solo se ofrecen subcategorías propias con modelos, sin repetir el nombre de la categoría', () => {
    const children = [{id: '11', slug: 'hombre-zapatillas', name: 'Hombre - Zapatillas'}, {id: '12', slug: 'hombre-casual', name: 'Hombre - Casual'},
        {id: '13', slug: 'hombre-botas', name: 'Hombre - Botas'}, {id: '14', slug: 'hombre-sandalias', name: 'Sandalias'}];
    // La búsqueda cuenta también colecciones de otras categorías (calzado unisex).
    const counts = [{collection: {slug: 'mujer-casual'}, count: 1}, {collection: {slug: 'hombre-zapatillas'}, count: 3},
        {collection: {slug: 'calzado-hombre'}, count: 9}, {collection: {slug: 'hombre-casual'}, count: 2}, {collection: {slug: 'hombre-sandalias'}, count: 1}];
    assert.deepEqual(facts.subcategories('Hombre', children, counts), [
        {id: '11', slug: 'hombre-zapatillas', label: 'Zapatillas', count: 3},
        {id: '12', slug: 'hombre-casual', label: 'Casual', count: 2},
        {id: '14', slug: 'hombre-sandalias', label: 'Sandalias', count: 1},
    ]);
    assert.deepEqual(facts.subcategories('Infantil', [{id: '21', slug: 'infantil-bebes', name: 'Infantil - Bebés'}], []), [], 'sin modelos no hay accesos');
    assert.equal(facts.shortName('Hombre', 'Hombre - Botas'), 'Botas', 'el título de la subcategoría no repite la categoría');
    assert.equal(facts.shortName('Hombre', 'Sandalias'), 'Sandalias');
});

test('el precio desde es el mínimo de rangos y precios únicos', () => {
    assert.equal(facts.lowestPrice([{__typename: 'PriceRange', min: 2360, max: 5000}, {__typename: 'SinglePrice', value: 1990}]), 1990);
    assert.equal(facts.lowestPrice([{__typename: 'SinglePrice', value: 0}]), 0);
    assert.equal(facts.lowestPrice([]), null);
    assert.equal(facts.lowestPrice([null, {}]), null);
});

test('la percha es accesible y cada zapato lleva a su estilo (ECOMM-245)', () => {
    const band = read('features/collections/rack-band.tsx');
    assert.match(band, /<section aria-labelledby=\{id\} className="paper-band" data-paper=\{paper\}>/);
    assert.match(band, /<h1 id=\{id\} className=\{`band-title /, 'el nombre es el único h1');
    assert.match(band, /<nav aria-label=\{navLabel\} className="rack-nav">/);
    assert.match(band, /<Link href=\{item\.href\} className="rack-item" aria-current=\{item\.current \? 'page' : undefined\}>/);
    assert.match(band, /<span className="rack-name">\{item\.label\}<\/span><span className="rack-detail">\{item\.detail\}<\/span>/, 'nombre y cantidad a la vista');
    assert.match(band, /<ShoePhoto photo=\{item\.photo\}/);
    assert.match(read('features/products/shoe-photo.tsx'), /alt=""/, 'la foto es decorativa: el enlace ya dice el estilo');
    assert.match(band, /<BreadcrumbPage>\{current\}<\/BreadcrumbPage>/);
    assert.match(read('features/collections/routes/loading.tsx'), /<RackBandSkeleton\/>/, 'la carga guarda el lugar de la percha');
    const css = read('app/[locale]/globals.css');
    assert.match(css, /\.paper-band :focus-visible \{ outline: 2px solid var\(--ink\)/);
    assert.doesNotMatch(css, /\.page-hero/, 'sin los estilos del encabezado anterior');
});

test('categorías y talleres usan la percha y el plano con cifras del catálogo', () => {
    const collection = read('features/collections/collection-hero.tsx');
    assert.match(collection, /\{hero\.models \? <p>\{facts\}<\/p> : <>/, 'sin modelos no se muestran cifras vacías');
    assert.match(collection, /<p>\{t\('hero\.empty'\)\}<\/p>[\s\S]*<Link href="\/search" className="band-link">\{t\('hero\.emptyCta'\)\}<\/Link>/);
    assert.match(collection, /items=\{rack\.map\(item => \(\{href: `\/collection\/\$\{item\.slug\}`, label: item\.label, detail: t\('hero\.modelCount', \{count: item\.count\}\), photo: item\.photo, current: item\.slug === slug\}\)\)\}/);
    assert.match(collection, /getCollectionRack\(hero\.parent\?\.slug \?\? slug, locale\)/, 'una subcategoría muestra la percha de su categoría');
    assert.match(collection, /steps=\{\[\{label: t\('home'\), href: '\/'\}, \.\.\.\(hero\.parent \? \[\{label: hero\.parent\.name, href: `\/collection\/\$\{hero\.parent\.slug\}`\}\] : \[\]\)\]\}/);
    assert.match(read('features/collections/routes/page.tsx'), /hero \? <CollectionHero slug=\{slug\} hero=\{hero\} locale=\{locale\}\/>/);
    assert.match(read('features/collections/data.ts'), /const picked = pickModels\(groups, models, photos\);/);
    const workshops = read('features/seller/workshops/workshops-hero.tsx');
    assert.match(workshops, /href="\/seller-registration"/);
    assert.match(workshops, /workshop\.storefront\?\.showAddress \?\? true/, 'una dirección oculta no resalta su calle');
    assert.match(workshops, /<CevallosPlan streets=\{streets\} label=\{/);
    assert.match(workshops, /href="https:\/\/www\.openstreetmap\.org\/copyright"/, 'los datos del plano se atribuyen a OpenStreetMap');
    assert.match(read('features/seller/workshops/cevallos-plan.tsx'), /role="img" aria-label=\{label\}/);
    assert.match(read('features/seller/workshops/routes/list-page.tsx'), /<WorkshopsHero workshops=\{workshops\} models=\{models\} locale=\{locale\}\/>/);
});

test('los textos de los encabezados existen en es, en y de', () => {
    for (const lang of ['es', 'en', 'de']) {
        const collection = messages('collections', lang).Collection.hero;
        for (const key of ['styles', 'facts', 'factsOneSize', 'factsPlain', 'modelCount', 'empty', 'emptyCta']) assert.ok(collection[key], `${lang} Collection.hero.${key}`);
        const workshops = messages('seller', lang).Workshops.hero;
        for (const key of ['facts', 'factsWorkshops', 'how', 'sellCta', 'streets', 'map', 'mapEmpty', 'station', 'osm']) assert.ok(workshops[key], `${lang} Workshops.hero.${key}`);
    }
});
