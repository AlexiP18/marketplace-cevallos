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
import {getProductWhatsappContacts, getProductWorkshops} from '@/features/seller/workshops/data';
import {preconnect} from 'react-dom';
import {readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';
import Image from 'next/image';
import {Price} from '@/features/pricing/price';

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


export async function FeaturedProductSpotlight() {
    const products = await getFeaturedCollectionProducts(await getActiveCurrencyCode());
    if (!products[0]) return null;
    const product = readFragment(ProductCardFragment, products[0]);
    const spotlightImage = product.productAsset ? new URL(product.productAsset.preview) : null;
    if (spotlightImage) {
        // Vendure crops empty margins by image entropy; contain keeps the result complete at every width.
        spotlightImage.searchParams.set('w', '960');
        spotlightImage.searchParams.set('h', '640');
        spotlightImage.searchParams.set('mode', 'crop');
    }
    const price = product.priceWithTax.__typename === 'PriceRange' ? product.priceWithTax.min : product.priceWithTax.__typename === 'SinglePrice' ? product.priceWithTax.value : null;
    return <Link href={`/product/${product.slug}`} className="product-spotlight">
        <div className="relative h-40 sm:h-52 lg:h-60">{spotlightImage && <Image src={spotlightImage.toString()} alt="" fill preload unoptimized className="object-contain p-3 sm:p-5"/>}</div>
        <div className="flex flex-col gap-1 border-t border-slate-100 px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <span className="font-semibold">{product.productName}</span>{price !== null && <span className="font-bold"><Price value={price} currencyCode={product.currencyCode}/></span>}
        </div>
    </Link>;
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
    const [whatsapp, workshops] = await Promise.all([getProductWhatsappContacts(productIds), getProductWorkshops(productIds)]);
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
            <ProductCarousel title={t('featuredProducts')} products={products} preloadFirstProduct whatsapp={whatsapp} workshops={workshops}/>
            <div className="container mx-auto -mt-6 mb-8 flex justify-center px-4">{viewAll}</div>
        </div>
    )
}
