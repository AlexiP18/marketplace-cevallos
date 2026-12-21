import {ProductCarousel} from "@/features/products/components/product-carousel";
import {ProductStack} from '@/features/products/components/product-stack';
import {getRouteLocale} from "@/platform/i18n/server";
import {cacheLife, cacheTag} from "next/cache";
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {query} from "@/platform/vendure/api";
import {FeaturedProductsQuery} from '@/features/products/graphql';
import { Link } from '@/platform/i18n/navigation';
import {ArrowRight} from "lucide-react";
import {getTranslations} from 'next-intl/server';
import {getActiveCampaigns} from '@/features/campaigns/data';
import {campaignsByWorkshop} from '@/features/campaigns/pricing';
import {getProductWhatsappContacts, getProductWorkshops} from '@/features/seller/workshops/data';
import {getProductCardStock} from './product-data';
import {getShoePhoto} from './shoe-photos';
import {preconnect} from 'react-dom';
import {readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';

function getAssetOrigin(preview?: string) {
    if (!preview) return undefined;

    try {
        return new URL(preview).origin;
    } catch {
        return undefined;
    }
}

async function getFeaturedCollectionProducts(currencyCode: string) {
    'use cache'
    cacheLife('days')

    const locale = await getRouteLocale();
    cacheTag(`featured-${locale}-${currencyCode}`);
    cacheTag('products');

    const result = await query(FeaturedProductsQuery, {
        input: {
            take: 12,
            skip: 0,
            groupByProduct: true
        }
    }, {languageCode: locale, currencyCode});

    return result.data.search.items;
}


/**
 * ECOMM-227: hasta 30 modelos con foto para la rueda del inicio. El grupo va en caché; el navegador lo baraja en cada
 * carga. La foto se pide cuadrada y entera (`mode=resize`) en WebP. ECOMM-245: un modelo cuya foto no carga no entra.
 */
export async function getHeroWheelProducts(currencyCode: string) {
    'use cache'
    cacheLife('hours')

    const locale = await getRouteLocale();
    cacheTag(`hero-wheel-${locale}-${currencyCode}`);
    cacheTag('products');

    const result = await query(FeaturedProductsQuery, {input: {take: 30, skip: 0, groupByProduct: true}}, {languageCode: locale, currencyCode});
    const photos = await Promise.all(result.data.search.items.map(item => {
        const asset = readFragment(ProductCardFragment, item).productAsset;
        return asset ? getShoePhoto(asset.preview) : null;
    }));
    return result.data.search.items.flatMap((item, index) => {
        const product = readFragment(ProductCardFragment, item);
        if (!product.productAsset || !photos[index]) return [];
        const image = new URL(product.productAsset.preview);
        image.searchParams.set('w', '480');
        image.searchParams.set('h', '480');
        image.searchParams.set('mode', 'resize');
        image.searchParams.set('format', 'webp');
        const range = product.priceWithTax.__typename === 'PriceRange' ? product.priceWithTax : null;
        const price = range ? range.min : product.priceWithTax.__typename === 'SinglePrice' ? product.priceWithTax.value : null;
        if (price === null) return [];
        return [{id: String(product.productId), name: product.productName, slug: product.slug, image: image.toString(), price, fromPrice: Boolean(range && range.min !== range.max), currencyCode: product.currencyCode}];
    });
}

export async function FeaturedProducts() {
    const locale = await getRouteLocale();
    const currencyCode = await getActiveCurrencyCode();
    const t = await getTranslations({locale, namespace: 'Product'});
    const products = await getFeaturedCollectionProducts(currencyCode);
    if (!products.length) return null;
    const firstProduct = products[0]
        ? readFragment(ProductCardFragment, products[0])
        : undefined;
    const assetOrigin = getAssetOrigin(firstProduct?.productAsset?.preview);

    if (assetOrigin) {
        preconnect(assetOrigin);
    }

    const productIds = products.map(item => readFragment(ProductCardFragment, item).productId);
    const [whatsapp, workshops, campaigns] = await Promise.all([getProductWhatsappContacts(productIds), getProductWorkshops(productIds), getActiveCampaigns().then(campaignsByWorkshop)]);
    const viewAll = <Link
        href="/search"
        className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline underline-offset-4 transition-colors"
    >
        {t('viewAllProducts')}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true"/>
    </Link>;

    // ECOMM-215: con uno o dos productos no hay pila que formar; se ven lado a lado, como antes.
    if (products.length > 2) return <ProductStack title={t('featuredProducts')} products={products} whatsapp={whatsapp} workshops={workshops}>
        <div className="mt-4">{viewAll}</div>
    </ProductStack>;
    return (
        <div>
            <ProductCarousel title={t('featuredProducts')} products={products} preloadFirstProduct whatsapp={whatsapp} workshops={workshops} stock={getProductCardStock(productIds)} campaigns={campaigns}/>
            <div className="container mx-auto -mt-6 mb-8 flex justify-center px-4">{viewAll}</div>
        </div>
    )
}
