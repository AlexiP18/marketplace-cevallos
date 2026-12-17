import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import type {ProductWhatsappContact, WorkshopSocialLinks} from './contact';
import type {WorkshopStorefront} from './theme';

// La introspección base de Vendure no incluye las extensiones públicas del plugin multivendor.

export interface WorkshopSummary {
    id: string;
    slug: string;
    businessName: string;
    address: string;
    contactPhone: string;
    logo: {preview: string} | null;
    storefront: WorkshopStorefront | null;
}

export interface WorkshopProfile extends WorkshopSummary {
    socialLinks: WorkshopSocialLinks | null;
    /** Correo de contacto; nulo si el taller lo ocultó (ECOMM-121). */
    contactEmail: string | null;
}

export interface ProductWorkshop {
    slug: string;
    businessName: string;
    logo: {preview: string} | null;
}

const WORKSHOP_PAGE_SIZE = 100;

const STOREFRONT_FIELDS = `storefront {
    backgroundType backgroundCss backgroundImage { preview } overlayOpacity textColor
    primaryColor primaryForeground accentColor accentForeground tagline about schedule
    showAddress showPhone showEmail showWhatsapp showSocial
}`;

const WorkshopListQuery = parse(`query StorefrontWorkshopList($skip: Int!, $take: Int!) {
    activeSellerProfiles(options: {skip: $skip, take: $take, sort: {businessName: ASC}}) {
        totalItems
        items { id slug businessName address contactPhone logo { preview } ${STOREFRONT_FIELDS} }
    }
}`) as TadaDocumentNode<{activeSellerProfiles: {totalItems: number; items: WorkshopSummary[]}}, {skip: number; take: number}>;

const WorkshopProfileQuery = parse(`query StorefrontWorkshopProfile($slug: String!) {
    sellerProfileBySlug(slug: $slug) {
        id slug businessName address contactPhone contactEmail logo { preview }
        socialLinks { facebook instagram tiktok whatsapp website googleMaps }
        ${STOREFRONT_FIELDS}
    }
}`) as TadaDocumentNode<{sellerProfileBySlug: WorkshopProfile | null}, {slug: string}>;

const ProductWorkshopQuery = parse(`query StorefrontProductWorkshop($slug: String!) {
    product(slug: $slug) { workshop { slug businessName logo { preview } } }
}`) as TadaDocumentNode<{product: {workshop: ProductWorkshop | null} | null}, {slug: string}>;

/** Todos los talleres activos (la API pagina; se recorren todas las páginas). */
export async function getWorkshops(locale: string): Promise<WorkshopSummary[]> {
    'use cache';
    cacheLife('minutes');
    cacheTag('seller-profiles');
    const workshops: WorkshopSummary[] = [];
    for (let skip = 0; ; skip += WORKSHOP_PAGE_SIZE) {
        const page = (await query(WorkshopListQuery, {skip, take: WORKSHOP_PAGE_SIZE}, {languageCode: locale})).data.activeSellerProfiles;
        workshops.push(...page.items);
        if (!page.items.length || workshops.length >= page.totalItems) return workshops;
    }
}

/** Perfil público de un taller activo; nulo si no existe o no está activo. */
export async function getWorkshop(slug: string, locale: string): Promise<WorkshopProfile | null> {
    'use cache';
    cacheLife('minutes');
    cacheTag('seller-profiles');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 255) return null;
    return (await query(WorkshopProfileQuery, {slug}, {languageCode: locale})).data.sellerProfileBySlug;
}

/** Taller dueño del producto, para enlazar desde su ficha. */
export async function getProductWorkshop(productSlug: string, locale: string): Promise<ProductWorkshop | null> {
    'use cache';
    cacheLife('minutes');
    cacheTag('seller-profiles');
    cacheTag('products');
    return (await query(ProductWorkshopQuery, {slug: productSlug}, {languageCode: locale})).data.product?.workshop ?? null;
}

const ProductWhatsappQuery = parse(`query StorefrontProductWhatsapp($ids: [ID!]!) {
    productWorkshopContacts(productIds: $ids) { productId workshopSlug workshopName whatsapp }
}`) as TadaDocumentNode<{productWorkshopContacts: Array<ProductWhatsappContact & {productId: string}>}, {ids: string[]}>;

/**
 * WhatsApp del taller de cada producto, en una sola consulta por grilla (ECOMM-72). Si la API no responde, las
 * tarjetas se muestran sin botón: pedir información no debe impedir ver los productos.
 */
export async function getProductWhatsappContacts(productIds: string[]): Promise<Record<string, ProductWhatsappContact>> {
    'use cache';
    cacheLife('minutes');
    cacheTag('seller-profiles');
    cacheTag('products');
    const ids = [...new Set(productIds)].filter(id => /^\d+$/.test(id)).slice(0, 100);
    if (!ids.length) return {};
    try {
        const contacts = (await query(ProductWhatsappQuery, {ids})).data.productWorkshopContacts;
        return Object.fromEntries(contacts.map(({productId, ...contact}) => [productId, contact]));
    } catch (error) {
        console.error('WhatsApp de productos no disponible:', error instanceof Error ? error.message : String(error));
        return {};
    }
}

export interface ProductCardWorkshop {
    workshopSlug: string;
    workshopName: string;
}
const ProductWorkshopsQuery = parse(`query StorefrontProductWorkshops($ids: [ID!]!) {
    productWorkshops(productIds: $ids) { productId workshopSlug workshopName }
}`) as TadaDocumentNode<{productWorkshops: Array<ProductCardWorkshop & {productId: string}>}, {ids: string[]}>;

/**
 * Taller de cada producto para el encabezado de las tarjetas (ECOMM-117), en una sola consulta por grilla. Si la API
 * no responde, las tarjetas se muestran sin taller.
 */
export async function getProductWorkshops(productIds: string[]): Promise<Record<string, ProductCardWorkshop>> {
    'use cache';
    cacheLife('minutes');
    cacheTag('seller-profiles');
    cacheTag('products');
    const ids = [...new Set(productIds)].filter(id => /^\d+$/.test(id)).slice(0, 100);
    if (!ids.length) return {};
    try {
        const rows = (await query(ProductWorkshopsQuery, {ids})).data.productWorkshops;
        return Object.fromEntries(rows.map(({productId, ...workshop}) => [productId, workshop]));
    } catch (error) {
        console.error('Talleres de productos no disponibles:', error instanceof Error ? error.message : String(error));
        return {};
    }
}

const ProductSizeChartsQuery = parse(`query StorefrontProductSizeCharts($ids: [ID!]!) {
    productSizeCharts(productIds: $ids) { productId workshopName isReference sizes { size lengthMm } }
}`) as TadaDocumentNode<{productSizeCharts: Array<{productId: string; workshopName: string; isReference: boolean; sizes: Array<{size: string; lengthMm: number}>}>}, {ids: string[]}>;

/**
 * Tabla de tallas del taller de cada producto (ECOMM-73), en una sola consulta. Si la API no responde, la tienda
 * muestra igual el recordatorio de medir el pie, sin medidas del taller.
 */
export async function getProductSizeCharts(productIds: string[]): Promise<Record<string, {workshopName: string; isReference: boolean; sizes: Array<{size: string; lengthMm: number}>}>> {
    'use cache';
    cacheLife('minutes');
    cacheTag('seller-profiles');
    cacheTag('products');
    const ids = [...new Set(productIds)].filter(id => /^\d+$/.test(id)).slice(0, 100);
    if (!ids.length) return {};
    try {
        const charts = (await query(ProductSizeChartsQuery, {ids})).data.productSizeCharts;
        return Object.fromEntries(charts.map(({productId, ...chart}) => [productId, chart]));
    } catch (error) {
        console.error('Tablas de tallas no disponibles:', error instanceof Error ? error.message : String(error));
        return {};
    }
}

const ReferenceSizeChartQuery = parse(`query StorefrontReferenceSizeChart { referenceSizeChart { size lengthMm } }`) as TadaDocumentNode<{referenceSizeChart: Array<{size: string; lengthMm: number}>}, Record<string, never>>;

/** Tabla de referencia general (20 al 45) para «Medir mi pie» del catálogo (ECOMM-73); vacía si la API falla. */
export async function getReferenceSizeChart(): Promise<Array<{size: string; lengthMm: number}>> {
    'use cache';
    cacheLife('hours');
    cacheTag('seller-profiles');
    try {
        return (await query(ReferenceSizeChartQuery, {})).data.referenceSizeChart;
    } catch (error) {
        console.error('Tabla de referencia no disponible:', error instanceof Error ? error.message : String(error));
        return [];
    }
}

const PublishedModelsQuery = parse(`query StorefrontPublishedModels {
    search(input: {take: 0, groupByProduct: true}) { totalItems }
}`) as unknown as TadaDocumentNode<{search: {totalItems: number}}, Record<string, never>>;

/** Modelos publicados en la tienda (productos agrupados), para el encabezado de Talleres (ECOMM-88). */
export async function getPublishedModelCount(locale: string): Promise<number | null> {
    'use cache';
    cacheLife('hours');
    cacheTag('collection');
    try {
        return (await query(PublishedModelsQuery, {}, {languageCode: locale})).data.search.totalItems;
    } catch {
        return null;
    }
}

const WorkshopProductCountsQuery = parse(`query StorefrontWorkshopProductCounts {
    workshopProductCounts { workshopSlug products }
}`) as unknown as TadaDocumentNode<{workshopProductCounts: Array<{workshopSlug: string; products: number}>}, Record<string, never>>;

/** Productos publicados por taller (ECOMM-89); un taller que no aparece no tiene productos. */
export async function getWorkshopProductCounts(locale: string): Promise<Record<string, number>> {
    'use cache';
    cacheLife('hours');
    cacheTag('seller-profiles');
    cacheTag('collection');
    try {
        const rows = (await query(WorkshopProductCountsQuery, {}, {languageCode: locale})).data.workshopProductCounts;
        return Object.fromEntries(rows.map(row => [row.workshopSlug, row.products]));
    } catch {
        return {};
    }
}

const WorkshopStatsQuery = parse(`query StorefrontWorkshopStats($input: SearchInput!) {
    search(input: $input) { totalItems items { currencyCode priceWithTax { __typename ... on PriceRange { min } ... on SinglePrice { value } } } }
}`) as unknown as TadaDocumentNode<{search: {totalItems: number; items: Array<{currencyCode: string; priceWithTax: {min?: number; value?: number}}>}}, {input: Record<string, unknown>}>;

export interface WorkshopStats {
    /** Modelos publicados (productos agrupados). */
    models: number;
    /** Precio con impuestos más bajo, en centavos; nulo sin modelos. */
    lowestPrice: number | null;
    currencyCode: string;
}

/** ECOMM-244: modelos publicados y precio más bajo de un taller, para su tarjeta en la cinta del inicio. */
export async function getWorkshopStats(slug: string, locale: string, currencyCode: string): Promise<WorkshopStats> {
    'use cache';
    cacheLife('minutes');
    cacheTag('products');
    cacheTag(`workshop-${slug}`);
    const result = await query(WorkshopStatsQuery, {input: {workshop: slug, groupByProduct: true, take: 1, skip: 0, sort: {price: 'ASC'}}}, {languageCode: locale, currencyCode});
    const cheapest = result.data.search.items[0];
    const price = cheapest ? cheapest.priceWithTax.min ?? cheapest.priceWithTax.value ?? null : null;
    return {models: result.data.search.totalItems, lowestPrice: typeof price === 'number' ? price : null, currencyCode: cheapest?.currencyCode ?? currencyCode};
}
