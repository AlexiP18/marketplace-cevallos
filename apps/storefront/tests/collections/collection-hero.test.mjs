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
    assert.equal(facts.isRootCategory('calzado-mujer'), true);
    assert.equal(facts.isRootCategory('mujer-flats'), false, 'las subcategorías usan su propia descripción');
});

test('el rango de tallas ordena por número e ignora valores no numéricos', () => {
    assert.deepEqual(facts.sizeRange(['38', '21', '43', '9', ' 40 ']), {min: '9', max: '43'});
    assert.deepEqual(facts.sizeRange(['36,5', '35', 'Única']), {min: '35', max: '36,5'});
    assert.deepEqual(facts.sizeRange(['38']), {min: '38', max: '38'});
    assert.equal(facts.sizeRange([]), null);
    assert.equal(facts.sizeRange(['S', 'M']), null);
});

test('solo se ofrecen subcategorías propias con modelos, sin repetir el nombre de la categoría', () => {
    const children = [{slug: 'hombre-zapatillas', name: 'Hombre - Zapatillas'}, {slug: 'hombre-casual', name: 'Hombre - Casual'},
        {slug: 'hombre-botas', name: 'Hombre - Botas'}, {slug: 'hombre-sandalias', name: 'Sandalias'}];
    // La búsqueda cuenta también colecciones de otras categorías (calzado unisex).
    const counts = [{collection: {slug: 'mujer-casual'}, count: 1}, {collection: {slug: 'hombre-zapatillas'}, count: 3},
        {collection: {slug: 'calzado-hombre'}, count: 9}, {collection: {slug: 'hombre-casual'}, count: 2}, {collection: {slug: 'hombre-sandalias'}, count: 1}];
    assert.deepEqual(facts.subcategories('Hombre', children, counts), [
        {slug: 'hombre-zapatillas', label: 'Zapatillas', count: 3},
        {slug: 'hombre-casual', label: 'Casual', count: 2},
        {slug: 'hombre-sandalias', label: 'Sandalias', count: 1},
    ]);
    assert.deepEqual(facts.subcategories('Infantil', [{slug: 'infantil-bebes', name: 'Infantil - Bebés'}], []), [], 'sin modelos no hay accesos');
});

test('el precio desde es el mínimo de rangos y precios únicos', () => {
    assert.equal(facts.lowestPrice([{__typename: 'PriceRange', min: 2360, max: 5000}, {__typename: 'SinglePrice', value: 1990}]), 1990);
    assert.equal(facts.lowestPrice([{__typename: 'SinglePrice', value: 0}]), 0);
    assert.equal(facts.lowestPrice([]), null);
    assert.equal(facts.lowestPrice([null, {}]), null);
});

test('el encabezado común es accesible y no lleva texto propio', () => {
    const hero = read('components/page-hero.tsx');
    assert.match(hero, /<section aria-labelledby=\{id\}/);
    assert.match(hero, /<h1 id=\{id\}/);
    assert.match(hero, /<span className="page-hero-badge" aria-hidden="true">/);
    assert.match(hero, /<dl className=[\s\S]*<dt [\s\S]*<dd /, 'las cifras van en una lista de definiciones');
    const css = read('app/[locale]/globals.css');
    assert.match(css, /\.page-hero::before \{[^}]*border: 1\.5px dashed/, 'costura decorativa sin elementos en el DOM');
    assert.match(css, /\.page-hero a:focus-visible \{ outline: 2px solid #F3B48C/);
});

test('categorías y talleres usan el encabezado con cifras del catálogo', () => {
    const collection = read('features/collections/collection-hero.tsx');
    assert.match(collection, /hero\.models \? \[/, 'sin modelos no se muestran cifras vacías');
    assert.match(collection, /\{hero\.models === 0 && /);
    assert.match(collection, /<span className="sr-only">\{t\('hero\.modelCount', \{count: sub\.count\}\)\}<\/span>/);
    // ECOMM-244: la foto va en la galería que se expande; su título y su enlace llevan el nombre del modelo.
    assert.match(collection, /id: sample\.id, title: sample\.name, href: `\/product\/\$\{sample\.slug\}`/, 'cada foto enlaza a su producto con su nombre');
    assert.match(collection, /linkLabel: t\('hero\.view', \{name: sample\.name\}\)/);
    assert.match(read('features/collections/routes/page.tsx'), /hero \? <CollectionHero slug=\{slug\} hero=\{hero\} locale=\{locale\}\/>/);
    assert.match(read('features/collections/collection-icon.tsx'), /men: \{icon: Mars, accent: '#A04018'\}/);
    const workshops = read('features/seller/workshops/workshops-hero.tsx');
    assert.match(workshops, /href="\/seller-registration"/);
    assert.match(workshops, /label=\{t\('hero\.logos'\)\}/);
    assert.match(read('features/seller/workshops/routes/list-page.tsx'), /<WorkshopsHero workshops=\{workshops\} models=\{models\} locale=\{locale\}\/>/);
});

test('los textos de los encabezados existen en es, en y de', () => {
    for (const lang of ['es', 'en', 'de']) {
        const collection = messages('collections', lang).Collection.hero;
        for (const key of ['eyebrow', 'models', 'modelCount', 'sizes', 'from', 'explore', 'empty', 'emptyCta']) assert.ok(collection[key], `${lang} Collection.hero.${key}`);
        for (const key of ['men', 'women', 'kids', 'baby']) assert.ok(collection.taglines[key], `${lang} tagline ${key}`);
        const workshops = messages('seller', lang).Workshops.hero;
        for (const key of ['eyebrow', 'description', 'workshops', 'models', 'logos', 'sellTitle', 'sellBody', 'sellCta']) assert.ok(workshops[key], `${lang} Workshops.hero.${key}`);
        for (const key of ['direct', 'wholesale', 'payments']) assert.ok(workshops.benefits[key], `${lang} beneficio ${key}`);
    }
});
