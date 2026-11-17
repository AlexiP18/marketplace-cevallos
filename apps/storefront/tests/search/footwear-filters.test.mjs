import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/features/search/search-helpers.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const {buildSearchInput} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const optionsSource = readFileSync(new URL('../../src/features/search/footwear-filter-options.ts', import.meta.url), 'utf8');
const optionsCode = ts.transpileModule(optionsSource, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const options = await import(`data:text/javascript;base64,${Buffer.from(optionsCode).toString('base64')}`);
const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('combined attributes preserve text, facets, collection, sort and pagination', () => {
    const input = buildSearchInput({searchParams: {q: 'zapato', talla: '38', color: 'rojo', capellada: 'cuero', suela: 'tr', horma: 'anatomica', facets: ['1','2'], page: '2', sort: 'price-desc'}, collectionSlug: 'mujer'});
    assert.deepEqual(input.footwear, {tallas:['38'], color:'rojo', capellada:'cuero', suela:'tr'}, 'un enlace antiguo con horma no filtra a escondidas (ECOMM-80)');
    assert.deepEqual(input.facetValueFilters, [{and:'1'}, {and:'2'}]);
    assert.equal(input.term, 'zapato'); assert.equal(input.collectionSlug, 'mujer');
    assert.equal(input.skip, 12); assert.deepEqual(input.sort, {price:'DESC'});
});

test('empty, repeated and unknown attribute parameters are not sent as filters', () => {
    assert.deepEqual(buildSearchInput({searchParams: {color:['rojo','azul'],capellada:'',unexpected:'x'}}).footwear, {});
});

test('la talla se repite en la URL para elegir varias a la vez (ECOMM-81)', () => {
    assert.deepEqual(buildSearchInput({searchParams: {talla: ['38', ' 40 ', '38', '']}}).footwear, {tallas: ['38', '40']});
    assert.deepEqual(buildSearchInput({searchParams: {talla: Array.from({length: 40}, (_, index) => String(index))}}).footwear.tallas.length, 30);
    assert.deepEqual(options.toggleSize(['40'], '38'), ['38', '40']);
    assert.deepEqual(options.toggleSize(['38', '40'], '38'), ['40']);
    assert.deepEqual(options.filterOptions(['39', '41'], ['38', '41']), ['38', '39', '41'], 'las tallas elegidas siguen visibles');
    const filters = read('features/search/footwear-filters.tsx');
    assert.match(filters, /search\.getAll\('talla'\)/);
    assert.match(filters, /params\.append\('talla', size\)/);
    assert.match(filters, /<SizeFilter /);
    assert.match(filters, /grid grid-cols-5/);
    assert.match(filters, /aria-pressed=\{selected\.includes\(size\)\}/);
});

test('cada característica lleva su ícono decorativo (ECOMM-81)', () => {
    const filters = read('features/search/footwear-filters.tsx');
    assert.match(filters, /<FilterTitle icon=\{Ruler\}/);
    assert.match(filters, /<FilterTitle icon=\{Palette\}/);
    assert.match(filters, /icon=\{Layers\} title=\{t\('capellada'\)\}/);
    assert.match(filters, /icon=\{Footprints\} title=\{t\('suela'\)\}/);
    assert.match(filters, /<Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"\/>/);
});

test('la navegación muestra íconos en Catálogo, las categorías y Talleres (ECOMM-81)', () => {
    const icons = read('features/collections/collection-icon.tsx');
    for (const [slug, icon] of [['calzado-hombre', 'Mars'], ['calzado-mujer', 'Venus'], ['calzado-ninos', 'Backpack'], ['calzado-infantil', 'Baby']]) {
        assert.match(icons, new RegExp(`'${slug}': ${icon}`));
    }
    assert.match(icons, /COLLECTION_ICONS\[slug\] \?\? Footprints/);
    assert.match(icons, /<Icon className=\{className\} aria-hidden="true"\/>/);
    const navbar = read('site/navigation/navbar.tsx');
    assert.match(navbar, /<LayoutGrid className="size-4 shrink-0" aria-hidden="true"\/>\{t\('catalog'\)\}/);
    assert.match(navbar, /<Store className="size-4 shrink-0" aria-hidden="true"\/>\{t\('workshops'\)\}/);
    assert.match(read('site/navigation/navbar/navbar-collections.tsx'), /<CollectionIcon slug=\{collection\.slug\}\/>/);
    assert.match(read('site/navigation/navbar/mobile-nav.tsx'), /<CollectionIcon slug=\{collection\.slug\} className="h-5 w-5 shrink-0" \/>/);
});

test('la página de un taller filtra la búsqueda por su código y conserva los demás filtros', () => {
    const input = buildSearchInput({searchParams: {talla: '40', page: '2', sort: 'price-asc'}, workshop: 'nike'});
    assert.equal(input.workshop, 'nike');
    assert.deepEqual(input.footwear, {tallas: ['40']});
    assert.equal(input.skip, 12);
    assert.deepEqual(input.sort, {price: 'ASC'});
    assert.equal('workshop' in buildSearchInput({searchParams: {}}), false);
});

test('en compra al detal el bloque ofrece solo talla, color, capellada y suela (ECOMM-80)', () => {
    assert.deepEqual(options.FOOTWEAR_FILTER_KEYS, ['talla', 'color', 'capellada', 'suela']);
    assert.deepEqual(options.CLEARED_PARAMS, ['talla', 'color', 'capellada', 'suela', 'horma', 'facets', 'page']);
    assert.deepEqual(options.filterOptions(['40', '38', '9', '38', ''], null), ['9', '38', '40']);
    assert.deepEqual(options.filterOptions(['38'], '41'), ['38', '41'], 'el valor elegido sigue visible aunque ya no haya stock');
    assert.equal(options.materialLabelKey('sintetico'), 'sintetico');
    assert.equal(options.materialLabelKey('lona'), null);
    assert.equal(options.capitalize('lona'), 'Lona');
    const filters = read('features/search/footwear-filters.tsx');
    assert.doesNotMatch(filters, /horma/);
    assert.match(filters, /<ColorFilter /);
    assert.match(filters, /aria-pressed=\{pressed\}/);
    assert.match(filters, /swatchBackground\(swatchColors\(color\.name, color\.hex \? \[\{codigo: color\.hex\}\] : null\)\)/);
});

test('los colores son los que registraron los talleres, ordenados por nombre y con el elegido aunque falte', () => {
    const colors = [{value: 'negro', name: 'Negro', hex: '#000000'}, {value: 'azul', name: 'Azul', hex: '#1f4e9c'}, {value: '', name: 'Vacío', hex: null}];
    assert.deepEqual(options.colorOptions(colors, null).map(color => color.value), ['azul', 'negro']);
    assert.deepEqual(options.colorOptions(colors, 'verde').map(color => color.value), ['azul', 'negro', 'verde']);
    assert.deepEqual(options.colorOptions(colors, 'negro').length, 2);
    const data = read('features/search/footwear-filters-data.tsx');
    assert.match(data, /footwearFilterValues\(collectionSlug: \$collectionSlug, workshop: \$workshop\) \{ talla capellada suela colors \{ value name hex \} \}/);
});

test('categoría, búsqueda y taller usan el mismo bloque, sin las facetas genéricas', () => {
    assert.match(read('features/collections/routes/page.tsx'), /<FootwearFiltersData collectionSlug=\{slug\} \/>/);
    assert.match(read('features/seller/workshops/routes/detail-page.tsx'), /<FootwearFiltersData workshop=\{workshop\.slug\}\/>/);
    assert.match(read('features/search/routes/search-results.tsx'), /<FootwearFiltersData \/>/);
    for (const page of ['features/collections/routes/page.tsx', 'features/seller/workshops/routes/detail-page.tsx', 'features/search/routes/search-results.tsx']) {
        assert.doesNotMatch(read(page), /FacetFilters/, page);
    }
});

test('los mensajes del bloque existen en los tres idiomas y ya no incluyen la horma', async () => {
    const messages = Object.fromEntries(await Promise.all(['es', 'en', 'de'].map(async locale => [locale, JSON.parse(read(`features/search/messages/${locale}.json`)).FootwearFilters])));
    const keys = value => Object.entries(value).flatMap(([key, item]) => typeof item === 'object' ? keys(item).map(child => `${key}.${child}`) : [key]).sort();
    assert.deepEqual(keys(messages.en), keys(messages.es));
    assert.deepEqual(keys(messages.de), keys(messages.es));
    assert.equal('horma' in messages.es, false);
    assert.deepEqual(Object.keys(messages.es.materials), [...options.MATERIAL_LABELS]);
    assert.equal(messages.es.materials.sintetico, 'Sintético');
});
