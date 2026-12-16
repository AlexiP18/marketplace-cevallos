const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { addSectionMenuItems } = require('../src/plugins/shared/dashboard/section-menu');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'src/plugins', file), 'utf8');

test('ECOMM-234: agrega los ítems a la sección indicada, sin repetirlos ni tocar las demás', () => {
    const add = addSectionMenuItems('multivendor', [{ id: 'marketplace-coupons', title: 'Cupones', url: '/coupons' }, { id: 'footwear-price-tax', title: 'IVA', url: '/iva' }]);
    const config = { sections: [{ id: 'catalog', items: [{ id: 'products' }] }, { id: 'multivendor', items: [{ id: 'my-warehouse' }, { id: 'footwear-price-tax' }] }, { id: 'empty' }] };
    const result = add(config);
    assert.deepEqual(result.sections[1].items.map(item => item.id), ['my-warehouse', 'footwear-price-tax', 'marketplace-coupons'], 'IVA ya estaba: no se repite');
    assert.equal(result.sections[0], config.sections[0], 'las otras secciones no cambian');
    assert.equal(result.sections[2], config.sections[2], 'una sección sin ítems no se toca');
    assert.deepEqual(add(result).sections[1].items.length, 3, 'aplicarlo dos veces no duplica');
    // Sin la sección todavía (otra extensión la define después), no hace nada; se aplica cuando ya existen todas.
    assert.deepEqual(add({ sections: [{ id: 'catalog', items: [] }] }), { sections: [{ id: 'catalog', items: [] }] });
});

test('ECOMM-234: Cupones, IVA e Imágenes se agregan a Multivendedor con navSections y no con navMenuItem', () => {
    const coupons = read('coupons/dashboard/coupons-page.tsx');
    assert.doesNotMatch(coupons, /navMenuItem/);
    assert.match(coupons, /couponsMenuItem = \{ id: 'marketplace-coupons', title: 'Cupones', url: '\/coupons', icon: TicketPercent, requiresPermission: 'UpdateSeller' \}/);
    assert.match(read('coupons/dashboard/index.tsx'), /navSections: addSectionMenuItems\('multivendor', \[couponsMenuItem\]\)/);
    const tax = read('footwear-catalog/dashboard/price-tax-page.tsx');
    assert.doesNotMatch(tax, /navMenuItem/);
    assert.match(tax, /priceTaxMenuItem = \{ id: 'footwear-price-tax', title: 'IVA', url: '\/iva', icon: Percent, requiresPermission: 'ReadProduct' \}/);
    assert.match(read('footwear-catalog/dashboard/index.tsx'), /addSectionMenuItems\('multivendor', \[priceTaxMenuItem\]\)/);
    assert.match(read('media/dashboard/image-storage.tsx'), /export const addImageStorageMenuItem = addSectionMenuItems\('multivendor', \[\{ id: 'image-storage'/);
    // Las extensiones que se registran antes que `multivendor` no pueden usar `navMenuItem` con esa sección.
    const early = ['campaigns', 'coupons', 'footwear-catalog', 'labeling', 'media'];
    for (const plugin of early) {
        const dir = path.join(__dirname, '..', 'src/plugins', plugin, 'dashboard');
        for (const file of fs.readdirSync(dir, { recursive: true }).filter(name => /\.tsx?$/.test(name))) {
            assert.doesNotMatch(fs.readFileSync(path.join(dir, file), 'utf8'), /navMenuItem: \{\s*sectionId: 'multivendor'/, `${plugin}/${file}`);
        }
    }
});
