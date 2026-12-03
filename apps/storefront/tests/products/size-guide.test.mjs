import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/features/products/size-guide.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const {isSizeOptionGroup, lengthForSize, recommendSizeFromChart, formatCm} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const chart = {workshopName: 'Nike', sizes: [{size: '39', lengthMm: 252}, {size: '38', lengthMm: 245}, {size: '38.5', lengthMm: 248}]};

test('reconoce el grupo de talla y lee el largo de cada número según el taller (ECOMM-73)', () => {
    assert.equal(isSizeOptionGroup('calzado-talla-80'), true);
    assert.equal(isSizeOptionGroup('calzado-talla'), true);
    for (const code of ['calzado-color-80', 'calzado-rango-talla-80', 'tallas']) assert.equal(isSizeOptionGroup(code), false, code);
    assert.equal(lengthForSize(chart, '38'), 245);
    assert.equal(lengthForSize(chart, '38,5'), 248);
    assert.equal(lengthForSize(chart, '40'), null);
    assert.equal(lengthForSize(null, '38'), null);
});

test('recomienda el menor número que alcanza el pie y formatea cm según el idioma', () => {
    assert.equal(recommendSizeFromChart(chart, 246).size, '38.5');
    assert.equal(recommendSizeFromChart(chart, 245).size, '38');
    assert.equal(recommendSizeFromChart(chart, 260), null);
    assert.equal(recommendSizeFromChart(null, 240), null);
    assert.equal(formatCm(245, 'es'), '24,5 cm');
    assert.equal(formatCm(245, 'en'), '24.5 cm');
});

test('la ficha y el catálogo usan la tabla del taller y recuerdan medir el pie', () => {
    const info = read('features/products/components/product-info.tsx');
    assert.match(info, /isSizeOptionGroup\(group\.code\) && <SizeGuidePanel/);
    assert.match(read('features/products/routes/page.tsx'), /getProductSizeCharts\(\[String\(product\.id\)\]\)/);
    assert.match(read('features/catalog/data.ts'), /lengthForSize\(sizeCharts\[v\.productId\], v\.size\)/);
    assert.equal((read('features/catalog/components/product-card.tsx').match(/t\("measureReminder"\)/g) ?? []).length, 2);
});

test('las medidas de la tabla de referencia se rotulan como tales', () => {
    assert.match(read('features/products/components/product-info.tsx'), /sizeChart\?\.isReference \? 'sizeLengthApprox' : 'sizeLength'/);
    const panel = read('features/products/size-guide-panel.tsx');
    assert.match(panel, /t\('sizeChartReferenceNote'/);
    // ECOMM-170: la tabla solo se ve en «Medir mi pie»; el bloque de talla ya no tiene «Ver tabla de tallas».
    assert.doesNotMatch(panel, /sizeChartReferenceShow|sizeChartShow|showTable|<table/);
    assert.match(panel, /source=\{chart && !chart\.isReference \? \{kind: 'workshop'/);
    assert.match(read('features/products/foot-measure-dialog.tsx'), /source\.kind === 'reference' \? t\('recommendedFromReference'\)/);
    assert.match(read('features/catalog/components/product-card.tsx'), /variant\.lengthReference \? ` · \$\{t\("lengthReference"\)\}`/);
});

test('«Medir mi pie» (ficha y catálogo) usa un solo modal limitado a la tabla: del 20 al 45 con la de referencia', () => {
    const dialog = read('features/products/foot-measure-dialog.tsx');
    assert.match(dialog, /const min = hasChart \? chart\[0\]\.lengthMm : 220;/);
    assert.match(dialog, /const max = hasChart \? chart\[chart\.length - 1\]\.lengthMm : 295;/);
    assert.match(dialog, /<input type="range" min=\{min\} max=\{max\}/);
    assert.match(dialog, /Number\(entry\.size\) < ADULT_FROM/, 'columnas de niños y adultos');
    for (const key of ['measureStep1', 'measureStep2', 'measureStep3']) assert.match(dialog, new RegExp(`t\\('${key}'\\)`), key);
    assert.match(read('features/catalog/components/measurement.tsx'), /<FootMeasureDialog[\s\S]*sizes=\{chart\}[\s\S]*source=\{\{ kind: "reference" \}\}/);
    assert.match(read('features/products/size-guide-panel.tsx'), /<FootMeasureDialog/);
    assert.match(read('features/catalog/components/filters.tsx'), /chart=\{data\.referenceSizes\}/);
    assert.match(read('features/catalog/data.ts'), /getReferenceSizeChart\(\)/);
    const reference = [{size: '20', lengthMm: 123}, {size: '23', lengthMm: 140}, {size: '45', lengthMm: 285}];
    assert.equal(recommendSizeFromChart({workshopName: '', isReference: true, sizes: reference}, 123).size, '20');
    assert.equal(recommendSizeFromChart({workshopName: '', isReference: true, sizes: reference}, 135).size, '23');
    assert.equal(recommendSizeFromChart({workshopName: '', isReference: true, sizes: reference}, 285).size, '45');
});
