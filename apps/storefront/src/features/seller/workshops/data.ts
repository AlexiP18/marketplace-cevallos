import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import type {WorkshopSocialLinks} from './contact';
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
    showAddress showPhone showWhatsapp showSocial showWholesaleLink
}`;

const WorkshopListQuery = parse(`query StorefrontWorkshopList($skip: Int!, $take: Int!) {
    activeSellerProfiles(options: {skip: $skip, take: $take, sort: {businessName: ASC}}) {
        totalItems
        items { id slug businessName address contactPhone logo { preview } ${STOREFRONT_FIELDS} }
    }
}`) as TadaDocumentNode<{activeSellerProfiles: {totalItems: number; items: WorkshopSummary[]}}, {skip: number; take: number}>;

const WorkshopProfileQuery = parse(`query StorefrontWorkshopProfile($slug: String!) {
    sellerProfileBySlug(slug: $slug) {
        id slug businessName address contactPhone logo { preview }
        socialLinks { facebook instagram tiktok whatsapp website }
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
