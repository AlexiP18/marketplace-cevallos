const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '../src/plugins', file), 'utf8');

test('en el celular los campos tienen letra de 16 px y el botón del menú 44 px (ECOMM-104)', () => {
    const css = read('multivendor/dashboard/responsive.css');
    assert.match(read('multivendor/dashboard/index.tsx'), /import '\.\/responsive\.css';/);
    const mobile = css.slice(css.indexOf('@media (max-width: 767px)'));
    assert.match(mobile, /select,\s*textarea,[^{]*\{\s*font-size: 16px !important;/, 'Safari en iPhone no amplía la pantalla al escribir');
    assert.match(mobile, /input\[type="checkbox"\],\s*input\[type="radio"\]\s*\{\s*width: 20px;\s*height: 20px;/);
    assert.match(mobile, /\[data-sidebar="trigger"\]\s*\{\s*width: 44px !important;\s*height: 44px !important;/);
});

test('los selectores nativos mantienen la flecha a la derecha con appearance: base-select', () => {
    const css = read('multivendor/dashboard/responsive.css');
    const global = css.slice(0, css.indexOf('@media'));
    assert.match(global, /main select \{\s*display: flex;\s*align-items: center;\s*justify-content: space-between;/, 'en cualquier tamaño, no solo en el celular');
});

test('las listas muestran primero lo importante para el taller', () => {
    assert.match(read('footwear-catalog/dashboard/index.tsx'), /pageId: 'product-list', viewOptionDefaults: \{ columnOrder: \['featuredAsset', 'name',/);
    const orders = read('warehouse/dashboard/index.tsx');
    assert.match(orders, /pageId: 'order-list'/);
    assert.match(orders, /columnVisibility: \{ updatedAt: false, orderPlacedAt: true \}/);
    assert.match(orders, /columnOrder: \['code', 'customer', 'state', 'totalWithTax'/);
});

test('el kardex usa tarjetas en el celular y las etiquetas avisan que el diseño es para pantallas grandes', () => {
    const warehouse = read('warehouse/dashboard/kardex-view.tsx');
    assert.match(warehouse, /<ul className="space-y-2 md:hidden">\{data\?\.warehouseKardex\.items\.map/);
    // ECOMM-226: la tabla pasó a un marco desplazable con más columnas; en el celular siguen las tarjetas.
    assert.match(warehouse, /<div className="relative hidden md:block">\s*<div [^>]*className="max-h-\[70vh\] overflow-auto [^"]*"[^>]*data-kardex-table>\s*<table className="w-full min-w-\[1100px\]/);
    assert.match(read('labeling/dashboard/labeling-page.tsx'), /role="note"[^>]*md:hidden">En el celular puedes imprimir con tus plantillas guardadas/);
});
