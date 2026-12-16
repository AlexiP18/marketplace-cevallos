import { defineDashboardExtension } from '@vendure/dashboard';
import { ManageFootwearVariants, ProductVariantMatrix, ProductVariantsCatalogMatrix, ProductVariantsShortcut } from './components/product-variant-matrix';
import { ProductAssetsBlock } from './components/product-assets-block';
import { ProductRequiredGuard } from './components/product-required';
import { ProductColorCombinationsBlock } from './components/product-color-combinations-input';
import { ProductClassificationBlock } from './components/product-classification-block';
import { VariantBarcode } from './components/variant-barcode';
import { HiddenDashboardField } from './components/price-adjusted-multi-input';
import { ProductCodeInput } from './components/product-code-input';
import { ProductPricingBlock } from './components/product-pricing-input';
import { priceTaxMenuItem, priceTaxRoute } from './price-tax-page';
import { addSectionMenuItems } from '../../shared/dashboard/section-menu';
import '../../shared/dashboard/image-size-field';
import '../../shared/dashboard/dialog-frame.css';
import './catalog-fields.css';

defineDashboardExtension({
    routes: [priceTaxRoute],
    pageBlocks: [
        // ECOMM-187: aviso de datos obligatorios, arriba de la ficha. Detiene el guardado si falta algo; sin aviso, su
        // tarjeta vacía no se muestra (catalog-fields.css).
        {
            id: 'product-required-guard',
            location: { pageId: 'product-detail', column: 'main', position: { blockId: 'main-form', order: 'before' } },
            component: ProductRequiredGuard,
        },
        // ECOMM-185: Clasificación a la derecha; Colores y Precios en bloques propios, en ese orden, bajo la descripción.
        // ECOMM-187: Clasificación ocupa el lugar de «Valores de faceta». Las facetas no tienen uso: las categorías y los
        // filtros de la tienda salen de Género, Tipo y Estilo, y la tienda no muestra facetas. «Peso por par con caja»
        // (plugin de envíos) se ubica antes de ese bloque, así queda encima de Clasificación.
        {
            id: 'product-classification',
            title: 'Clasificación',
            location: { pageId: 'product-detail', column: 'side', position: { blockId: 'facet-values', order: 'replace' } },
            component: ({ context }) => <ProductClassificationBlock creating={!context.entity} />,
        },
        {
            id: 'product-color-combinations',
            title: 'Combinaciones de color',
            location: { pageId: 'product-detail', column: 'main', position: { blockId: 'main-form', order: 'after' } },
            component: ProductColorCombinationsBlock,
        },
        // ECOMM-187: hasta 4 fotos por producto. ECOMM-198: en la columna principal, debajo de «Combinaciones de color»
        // (los bloques «después de main-form» se muestran en el orden en que se registran).
        {
            id: 'product-footwear-assets',
            title: 'Fotos',
            location: { pageId: 'product-detail', column: 'main', position: { blockId: 'main-form', order: 'after' } },
            component: ProductAssetsBlock,
        },
        // Sin esto, el bloque nativo «Recursos» volvería a la columna lateral.
        {
            id: 'native-product-assets-hidden',
            location: { pageId: 'product-detail', column: 'side', position: { blockId: 'assets', order: 'replace' } },
            component: () => null,
        },
        // ECOMM-195: Precios ocupa el ancho completo, al final de la ficha (debajo de Variantes y de la columna lateral).
        // Vendure pone los bloques de ancho completo arriba; catalog-fields.css los manda al final. El bloque dibuja su
        // propia tarjeta porque los de ancho completo no la tienen.
        {
            id: 'product-pricing',
            title: 'Precios',
            location: { pageId: 'product-detail', column: 'full', position: { blockId: 'main-form', order: 'after' } },
            component: ProductPricingBlock,
        },
        // ECOMM-187: sin variantes, el bloque lleva a «Gestionar variantes»; ahí se crean.
        {
            id: 'product-footwear-variant-setup',
            title: 'Variantes de producto',
            location: {
                pageId: 'product-detail',
                column: 'main',
                position: { blockId: 'generate-variants', order: 'replace' },
            },
            component: ProductVariantsShortcut,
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
            // ECOMM-198: la tabla de combinaciones ocupa las dos columnas.
            location: {
                pageId: 'manage-product-variants',
                column: 'full',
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
    // ECOMM-234: «IVA» se agrega aquí porque `footwear-catalog` se registra antes que la sección `multivendor`.
    navSections: config => addSectionMenuItems('multivendor', [priceTaxMenuItem])({ ...config, sections: config.sections.map(section => section.id === 'catalog' && 'items' in section ? { ...section, items: section.items?.filter(item => item.id !== 'option-groups') } : section) }),
    // ECOMM-104: en el celular solo caben 2 o 3 columnas; el nombre va justo después de la foto. Solo es el orden
    // inicial: cada usuario puede cambiarlo y su preferencia se respeta.
    dataTables: [{ pageId: 'product-list', viewOptionDefaults: { columnOrder: ['featuredAsset', 'name', 'codigo', 'rangoTallas', 'enabled', 'slug'] } }],
});
