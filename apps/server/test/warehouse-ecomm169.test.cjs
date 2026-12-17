const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('ECOMM-169: cada línea de alistamiento trae la foto del calzado', () => {
    const schema = read('src/plugins/warehouse/api/warehouse.graphql.ts');
    assert.match(schema, /type WarehousePickLine \{[^}]*featuredAsset: Asset "ECOMM-180" attributes: WarehousePickAttributes! \}/);
    const service = read('src/plugins/warehouse/services/warehouse.service.ts');
    assert.match(service, /\.leftJoinAndSelect\('variant\.featuredAsset', 'variantAsset'\)\.leftJoinAndSelect\('product\.featuredAsset', 'productAsset'\)/);
    assert.match(service, /featuredAsset: line\.productVariant\.featuredAsset \?\? product\?\.featuredAsset \?\? null,/, 'la de la variante o, si no tiene, la del producto');
    assert.match(read('src/plugins/warehouse/dashboard/warehouse-queries.ts'), /shelves \{ shelfId code quantity scanned \} featuredAsset \{ preview \} attributes \{ talla color capellada suela \} \} \} \}`/);
});

test('ECOMM-169: foto en las tarjetas, en la tabla y en el modal «Escanear pares»', () => {
    const view = read('src/plugins/warehouse/dashboard/picking-view.tsx');
    const card = view.slice(view.indexOf('function PickCard('), view.indexOf('function PickDetail('));
    assert.match(card, /shoes\.slice\(0, 3\)\.map\(line => <ShoeThumb/);
    const detail = view.slice(view.indexOf('function PickDetail('), view.indexOf('export function PickingView('));
    assert.match(detail, /<td className="p-2"><div className="flex items-center gap-3"><ShoeThumb src=\{line\.featuredAsset\?\.preview\}/);
    const modal = view.slice(view.indexOf('<Dialog open={Boolean(scanning)}'));
    assert.match(modal, /<ScanList order=\{scanning\} fixed=\{scanning\.id === selected\?\.id \? fixed : null\} \/>/);
    const list = view.slice(view.indexOf('function ScanList('), view.indexOf('function PickCard('));
    // ECOMM-180: la variante se muestra con sus atributos (talla, color, capellada, suela).
    for (const piece of ['<ShoeThumb', '{lineName(line)}', '<PairAttributes line={line} />', '{line.sku}', 'Percha {shelves.join', 'de {line.quantity} pares']) assert.ok(list.includes(piece), piece);
    // ECOMM-212: la foto es un componente compartido de Bodega.
    assert.match(read('src/plugins/warehouse/dashboard/product-info.tsx'), /onError=\{\(\) => setFailed\(true\)\}/, 'una foto que no carga muestra un icono');
});

test('ECOMM-169: los botones de revisión caben en cualquier ancho', () => {
    const page = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    assert.match(page, /<div className="grid gap-3 @\[46rem\]:grid-cols-3" data-review-decisions>/);
    assert.doesNotMatch(page, /md:grid-cols-3" data-review-decisions/);
    assert.match(page, /className=\{`h-auto min-h-9 w-full justify-start whitespace-normal py-2 text-left/);
});
