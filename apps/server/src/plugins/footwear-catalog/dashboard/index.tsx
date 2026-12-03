import { defineDashboardExtension } from '@vendure/dashboard';
import { ManageFootwearVariants, ProductVariantMatrix, ProductVariantsCatalogMatrix } from './components/product-variant-matrix';
import { ProductColorCombinationsBlock } from './components/product-color-combinations-input';
import { ProductClassificationBlock } from './components/product-classification-block';
import { VariantBarcode } from './components/variant-barcode';
import { HiddenDashboardField } from './components/price-adjusted-multi-input';
import { ProductCodeInput } from './components/product-code-input';
import { ProductPricingBlock } from './components/product-pricing-input';
import './catalog-fields.css';

defineDashboardExtension({
    pageBlocks: [
        // ECOMM-185: Clasificación a la derecha; Colores y Precios en bloques propios, en ese orden, bajo la descripción.
        {
            id: 'product-classification',
            title: 'Clasificación',
            location: { pageId: 'product-detail', column: 'side', position: { blockId: 'enabled-toggle', order: 'after' } },
            component: ({ context }) => <ProductClassificationBlock creating={!context.entity} />,
        },
        {
            id: 'product-color-combinations',
            title: 'Combinaciones de color',
            location: { pageId: 'product-detail', column: 'main', position: { blockId: 'main-form', order: 'after' } },
            component: ProductColorCombinationsBlock,
        },
        {
            id: 'product-pricing',
            title: 'Precios',
            location: { pageId: 'product-detail', column: 'main', position: { blockId: 'main-form', order: 'after' } },
            component: ProductPricingBlock,
        },
        {
            id: 'product-footwear-variant-setup',
            title: 'Variantes de producto',
            location: {
                pageId: 'product-detail',
                column: 'main',
                position: { blockId: 'generate-variants', order: 'replace' },
            },
            component: ManageFootwearVariants,
        },
        {
            id: 'product-footwear-options',
            location: {
                pageId: 'product-detail',
                column: 'full',
                position: { blockId: 'option-groups', order: 'replace' },
            },
            component: () => null,
        },
        {
            id: 'manage-footwear-options',
            location: {
                pageId: 'manage-product-variants',
                column: 'full',
                position: { blockId: 'option-groups', order: 'replace' },
            },
            component: () => null,
        },
        {
            id: 'catalog-variant-matrix',
            title: 'Inventario por color y talla',
            location: {
                pageId: 'product-variant-list',
                column: 'full',
                position: { blockId: 'list-table', order: 'replace' },
            },
            component: ProductVariantsCatalogMatrix,
        },
        {
            id: 'editable-footwear-variant-matrix',
            title: 'Variantes',
            location: {
                pageId: 'manage-product-variants',
                column: 'main',
                position: { blockId: 'product-variants', order: 'replace' },
            },
            component: ManageFootwearVariants,
        },
        {
            id: 'footwear-variant-matrix',
            title: 'Variantes de producto',
            location: {
                pageId: 'product-detail',
                column: 'main',
                position: { blockId: 'product-variants-table', order: 'replace' },
            },
            component: ({ context }) => (
                <ProductVariantMatrix
                    productId={String(context.entity.id)}
                />
            ),
        },
        {
            id: 'variant-barcode',
            title: 'Código de barras',
            location: {
                pageId: 'product-variant-detail',
                column: 'main',
                position: { blockId: 'main-form', order: 'after' },
            },
            component: ({ context }) => (
                <VariantBarcode value={context.entity?.customFields?.codigoBarras || context.entity?.sku} />
            ),
        },
    ],
    customFormComponents: {
        customFields: [
            { id: 'product-code-input', component: ProductCodeInput },
            { id: 'hidden-dashboard-field', component: HiddenDashboardField },
        ],
    },
    navSections: config => ({ sections: config.sections.map(section => section.id === 'catalog' && 'items' in section ? { ...section, items: section.items?.filter(item => item.id !== 'option-groups') } : section) }),
    // ECOMM-104: en el celular solo caben 2 o 3 columnas; el nombre va justo después de la foto. Solo es el orden
    // inicial: cada usuario puede cambiarlo y su preferencia se respeta.
    dataTables: [{ pageId: 'product-list', viewOptionDefaults: { columnOrder: ['featuredAsset', 'name', 'codigo', 'rangoTallas', 'enabled', 'slug'] } }],
});
