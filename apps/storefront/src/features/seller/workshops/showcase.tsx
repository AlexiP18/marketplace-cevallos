import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {cacheLife, cacheTag} from 'next/cache';
import {getTranslations} from 'next-intl/server';
import {ProductHoverShowcase, type ShowcaseProduct} from '@/components/ui/product-hover-showcase';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {query} from '@/platform/vendure/api';
import {getShoePhoto} from '@/features/products/shoe-photos';

type Price = {__typename: 'PriceRange'; min: number; max: number} | {__typename: 'SinglePrice'; value: number};
const ShowcaseQuery = parse(`query WorkshopShowcase($input: SearchInput!) {
    search(input: $input) { items { productId productName slug description currencyCode productAsset { preview } priceWithTax { __typename ... on PriceRange { min max } ... on SinglePrice { value } } } }
}`) as unknown as TadaDocumentNode<{search: {items: Array<{productId: string; productName: string; slug: string; description: string; currencyCode: string; productAsset: {preview: string} | null; priceWithTax: Price}>}}, {input: Record<string, unknown>}>;

const sized = (preview: string, side: number) => {
    const url = new URL(preview);
    for (const [key, value] of Object.entries({w: String(side), h: String(side), mode: 'resize', format: 'webp'})) url.searchParams.set(key, value);
    return url.toString();
};
/** Texto plano corto a partir de la descripción en HTML del producto. */
export const plainSummary = (html: string, max = 180) => {
    const text = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

/** ECOMM-229: hasta 24 modelos con foto y precio del taller; el navegador los baraja y la vitrina muestra 6. */
async function getShowcaseProducts(slug: string, locale: string, currencyCode: string) {
    'use cache';
    cacheLife('minutes');
    cacheTag('products');
    cacheTag(`workshop-${slug}`);
    const result = await query(ShowcaseQuery, {input: {take: 24, skip: 0, groupByProduct: true, workshop: slug}}, {languageCode: locale, currencyCode});
    return result.data.search.items.filter(item => item.productAsset);
}

export async function WorkshopShowcase({slug, locale, accent}: {slug: string; locale: string; accent?: string | null}) {
    const currencyCode = await getActiveCurrencyCode();
    const [t, found] = await Promise.all([getTranslations({locale, namespace: 'Workshops'}), getShowcaseProducts(slug, locale, currencyCode).catch(() => [])]);
    // ECOMM-245: un modelo cuya foto no carga no entra en la vitrina, en lugar de mostrar una imagen rota.
    const photos = await Promise.all(found.map(item => getShoePhoto(item.productAsset!.preview)));
    const items = found.filter((_, index) => photos[index]);
    if (items.length < 2) return null;
    const money = (cents: number, currency: string) => new Intl.NumberFormat(toIntlLocale(locale), {style: 'currency', currency}).format(cents / 100);
    const products: ShowcaseProduct[] = items.map(item => {
        const price = item.priceWithTax.__typename === 'PriceRange'
            ? (item.priceWithTax.min === item.priceWithTax.max ? money(item.priceWithTax.min, item.currencyCode) : t('showcaseFrom', {price: money(item.priceWithTax.min, item.currencyCode)}))
            : money(item.priceWithTax.value, item.currencyCode);
        return {id: String(item.productId), name: item.productName, description: plainSummary(item.description ?? ''), price, image: sized(item.productAsset!.preview, 720), thumbnail: sized(item.productAsset!.preview, 160), href: `/product/${item.slug}`};
    });
    return <ProductHoverShowcase
        className="mb-10"
        products={products}
        accent={accent || 'var(--primary)'}
        labels={{region: t('showcaseRegion'), tablist: t('showcaseTabs'), view: t('showcaseView'), model: t.raw('showcaseModel') as string}}
    />;
}
