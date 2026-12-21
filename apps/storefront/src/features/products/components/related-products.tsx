import { ProductCarousel } from "@/features/products/components/product-carousel";
import { getRouteLocale } from "@/platform/i18n/server";
import { cacheLife, cacheTag } from "next/cache";
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import { query } from "@/platform/vendure/api";
import {GetCollectionProductsQuery} from '@/features/collections/graphql';
import { readFragment } from "@/platform/vendure/graphql";
import {ProductCardFragment} from '@/features/products/graphql';
import {getTranslations} from 'next-intl/server';
import {getProductWhatsappContacts, getProductWorkshops} from '@/features/seller/workshops/data';
import {getActiveCampaigns} from '@/features/campaigns/data';
import {campaignsByWorkshop} from '@/features/campaigns/pricing';
import {getProductCardStock} from '@/features/products/product-data';
import {categoryLevels, collectRelated, RELATED_MAX, type RelatedCategory} from '@/features/products/related-categories';

interface RelatedProductsProps {
    categories: RelatedCategory[];
    currentProductId: string;
}

const productIdOf = (item: Awaited<ReturnType<typeof getCategoryProducts>>[number]) => readFragment(ProductCardFragment, item).productId;

async function getCategoryProducts(collectionSlug: string, currencyCode: string) {
    'use cache'
    cacheLife('hours')

    const locale = await getRouteLocale();
    cacheTag(`related-products-${collectionSlug}-${locale}-${currencyCode}`);
    cacheTag('products');

    const result = await query(GetCollectionProductsQuery, {
        slug: collectionSlug,
        input: {
            collectionSlug: collectionSlug,
            take: RELATED_MAX + 1, // Uno más: el producto de la página se quita de la lista.
            skip: 0,
            groupByProduct: true
        }
    }, {languageCode: locale, currencyCode});

    return result.data.search.items;
}

/** Carrusel de productos de la misma categoría, justo debajo del producto (ECOMM-246). */
export async function RelatedProducts({ categories, currentProductId }: RelatedProductsProps) {
    const locale = await getRouteLocale();
    const currencyCode = await getActiveCurrencyCode();
    const t = await getTranslations({locale, namespace: 'Product'});
    const products = await collectRelated(categoryLevels(categories), currentProductId, slug => getCategoryProducts(slug, currencyCode), productIdOf);

    if (products.length === 0) {
        return null;
    }

    return (
        <ProductCarousel
            title={t('relatedProducts')}
            products={products}
            whatsapp={await getProductWhatsappContacts(products.map(item => readFragment(ProductCardFragment, item).productId))}
            workshops={await getProductWorkshops(products.map(item => readFragment(ProductCardFragment, item).productId))}
            stock={getProductCardStock(products.map(item => readFragment(ProductCardFragment, item).productId))}
            campaigns={campaignsByWorkshop(await getActiveCampaigns())}
        />
    );
}
