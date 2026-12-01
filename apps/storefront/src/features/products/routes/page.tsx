import {Suspense} from 'react';
import type { Metadata } from 'next';
import { Link } from '@/platform/i18n/navigation';
import { query } from '@/platform/vendure/api';
import {GetProductDetailQuery, GetProductStockQuery} from '@/features/products/graphql';
import { ProductImageCarousel } from '@/features/products/components/product-image-carousel';
import { ProductInfo } from '@/features/products/components/product-info';
import {ProductWorkshop} from '@/features/seller/workshops/product-workshop';
import {ProductWhatsappContact} from '@/features/seller/workshops/product-whatsapp-contact';
import {getProductSizeCharts, getProductWhatsappContacts} from '@/features/seller/workshops/data';
import {getProductOptionColors} from '@/features/products/option-colors';
import {getDisplayOptionGroups, withLiveStock} from '@/features/products/product-options';
import { RelatedProducts } from '@/features/products/components/related-products';
import {RatingBadge} from '@/features/reviews/rating-badge';
import {ReviewSection, ReviewSectionSkeleton} from '@/features/reviews/review-section';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '@/components/ui/accordion';
import {
    Breadcrumb,
    BreadcrumbList,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { notFound } from 'next/navigation';
import { cacheLife, cacheTag } from 'next/cache';
import { Truck, RotateCcw, ClipboardCheck, Clock } from 'lucide-react';
import { routing } from '@/platform/i18n/routing';
import {
    SITE_NAME,
    truncateDescription,
    buildCanonicalUrl,
} from '@/config/metadata';
import {getTranslations} from 'next-intl/server';
import {toOgLocale} from '@/platform/i18n/locale-utils';
import {getActiveCurrencyCode} from '@/features/currency/currency-server';
import {getRouteLocale} from '@/platform/i18n/server';

async function getProductData(slug: string, currencyCode: string) {
    'use cache';
    cacheLife('hours');

    const locale = await getRouteLocale();
    cacheTag(`product-${slug}-${locale}-${currencyCode}`);
    cacheTag('products');

    return await query(GetProductDetailQuery, {slug}, {languageCode: locale, currencyCode});
}

/** ECOMM-171: sin caché, para no ofrecer un par que otro comprador ya reservó o que la bodega descontó. */
async function getLiveStock(slug: string) {
    try {
        const result = await query(GetProductStockQuery, {slug});
        return result.data.product?.variants ?? null;
    } catch {
        return null;
    }
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/product/[slug]'>): Promise<Metadata> {
    const { slug } = await params;
    const locale = await getRouteLocale();
    const currencyCode = await getActiveCurrencyCode();
    const result = await getProductData(slug, currencyCode);
    const product = result.data.product;

    const t = await getTranslations({locale, namespace: 'Product'});

    if (!product) {
        return {
            title: t('notFound'),
        };
    }

    const description = truncateDescription(product.description);
    const fallbackDescription = t('shopProductAt', {name: product.name, siteName: SITE_NAME});
    const ogLocale = toOgLocale(locale);
    const productPath = `/product/${product.slug}`;
    const ogImageUrl = buildCanonicalUrl(`/${locale}${productPath}/opengraph-image`);

    return {
        title: product.name,
        description: description || fallbackDescription,
        alternates: {
            canonical: buildCanonicalUrl(`/${locale}${productPath}`),
            languages: Object.fromEntries(
                routing.locales.map((l) => [l, buildCanonicalUrl(`/${l}${productPath}`)])
            ),
        },
        openGraph: {
            title: product.name,
            description: description || fallbackDescription,
            type: 'website',
            locale: ogLocale,
            url: buildCanonicalUrl(`/${locale}${productPath}`),
            images: [
                {
                    url: ogImageUrl,
                    width: 1200,
                    height: 630,
                    alt: product.name,
                },
            ],
        },
        twitter: {
            card: 'summary_large_image',
            title: product.name,
            description: description || fallbackDescription,
            images: [ogImageUrl],
        },
    };
}

export default async function ProductDetailPage({
    params,
    searchParams,
}: PageProps<'/[locale]/product/[slug]'>) {
    const { slug } = await params;
    const searchParamsResolved = await searchParams;
    const locale = await getRouteLocale();
    const currencyCode = await getActiveCurrencyCode();
    const t = await getTranslations({locale, namespace: 'Product'});

    const [result, liveStock] = await Promise.all([getProductData(slug, currencyCode), getLiveStock(slug)]);

    const cachedProduct = result.data.product;

    if (!cachedProduct) {
        notFound();
    }
    const product = {...cachedProduct, variants: withLiveStock(cachedProduct.variants, liveStock)};

    // Get the primary collection (prefer deepest nested / most specific)
    const primaryCollection = product.collections?.find(c => c.parent?.id) ?? product.collections?.[0];

    // Hide options that belong to a shared option group but have no variant on
    // this product (Vendure 3.6 shared/global option groups).
    const productForDisplay = {...product, optionGroups: getDisplayOptionGroups(product)};
    // ECOMM-153: el WhatsApp del taller también sirve en «Mide tu pie» para preguntar por otros números.
    const [sizeCharts, optionColors, whatsappContacts] = await Promise.all([getProductSizeCharts([String(product.id)]), getProductOptionColors(product.slug), getProductWhatsappContacts([String(product.id)])]);
    const sizeChart = sizeCharts[String(product.id)] ?? null;

    return (
        <>
            <div className="container mx-auto px-4 py-8">
                {/* Breadcrumb Navigation */}
                <Breadcrumb className="mb-6">
                    <BreadcrumbList>
                        <BreadcrumbItem>
                            <BreadcrumbLink render={<Link href="/" />}>{t('home')}</BreadcrumbLink>
                        </BreadcrumbItem>
                        {primaryCollection && (
                            <>
                                <BreadcrumbSeparator />
                                <BreadcrumbItem>
                                    <BreadcrumbLink render={<Link href={`/collection/${primaryCollection.slug}`} />}>
                                        {primaryCollection.name}
                                    </BreadcrumbLink>
                                </BreadcrumbItem>
                            </>
                        )}
                        <BreadcrumbSeparator />
                        <BreadcrumbItem>
                            <BreadcrumbPage>{product.name}</BreadcrumbPage>
                        </BreadcrumbItem>
                    </BreadcrumbList>
                </Breadcrumb>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16">
                    {/* Left Column: Image Carousel */}
                    <div className="product-gallery lg:sticky lg:self-start">
                        <ProductImageCarousel images={product.assets} productName={product.name} />
                    </div>

                    {/* Right Column: Product Info */}
                    <div>
                        <Suspense fallback={null}><ProductWorkshop productSlug={product.slug} /></Suspense>
                        <Suspense fallback={null}><RatingBadge kind="PRODUCT" reviewKey={String(product.id)} className="mb-3" /></Suspense>
                        <ProductInfo product={productForDisplay} searchParams={searchParamsResolved} currencyCode={currencyCode} sizeChart={sizeChart} optionColors={optionColors} whatsapp={whatsappContacts[String(product.id)] ?? null} />
                        {/* Consultar al taller por WhatsApp desde la ficha (ECOMM-91). */}
                        <Suspense fallback={null}><ProductWhatsappContact productId={String(product.id)} productName={product.name} productSlug={product.slug} /></Suspense>
                    </div>
                </div>
            </div>

            {/* Shipping & Trust Badges */}
            <section className="py-8 mt-8 border-y border-border/50">
                <div className="container mx-auto px-4">
                    <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8">
                        <div className="inline-flex items-center gap-2 rounded-full bg-muted/60 px-4 py-2 text-sm font-medium text-muted-foreground">
                            <Truck className="h-4 w-4 text-primary" />
                            {t('trustBadges.fastShipping')}
                        </div>
                        <div className="inline-flex items-center gap-2 rounded-full bg-muted/60 px-4 py-2 text-sm font-medium text-muted-foreground">
                            <RotateCcw className="h-4 w-4 text-primary" />
                            {t('trustBadges.freeReturns')}
                        </div>
                        <div className="inline-flex items-center gap-2 rounded-full bg-muted/60 px-4 py-2 text-sm font-medium text-muted-foreground">
                            <ClipboardCheck className="h-4 w-4 text-primary" />
                            {t('trustBadges.secureCheckout')}
                        </div>
                        <div className="inline-flex items-center gap-2 rounded-full bg-muted/60 px-4 py-2 text-sm font-medium text-muted-foreground">
                            <Clock className="h-4 w-4 text-primary" />
                            {t('trustBadges.guarantee')}
                        </div>
                    </div>
                </div>
            </section>

            {/* Opiniones de compradores verificados (ECOMM-78) */}
            <div className="container mx-auto px-4 py-12">
                <Suspense fallback={<ReviewSectionSkeleton />}><ReviewSection kind="PRODUCT" reviewKey={String(product.id)} /></Suspense>
            </div>

            {/* Store FAQ Section */}
            <section className="py-16 bg-muted/30">
                <div className="container mx-auto px-4 max-w-2xl">
                    <h2 className="text-2xl font-bold text-center mb-8">{t('faq.title')}</h2>
                    <Accordion className="w-full">
                        <AccordionItem value="shipping">
                            <AccordionTrigger>{t('faq.shipping.question')}</AccordionTrigger>
                            <AccordionContent>
                                {t('faq.shipping.answer')}
                            </AccordionContent>
                        </AccordionItem>
                        <AccordionItem value="returns">
                            <AccordionTrigger>{t('faq.returns.question')}</AccordionTrigger>
                            <AccordionContent>
                                {t('faq.returns.answer')}
                            </AccordionContent>
                        </AccordionItem>
                        <AccordionItem value="tracking">
                            <AccordionTrigger>{t('faq.tracking.question')}</AccordionTrigger>
                            <AccordionContent>
                                {t('faq.tracking.answer')}
                            </AccordionContent>
                        </AccordionItem>
                        <AccordionItem value="international">
                            <AccordionTrigger>{t('faq.international.question')}</AccordionTrigger>
                            <AccordionContent>
                                {t('faq.international.answer')}
                            </AccordionContent>
                        </AccordionItem>
                    </Accordion>
                    {/* Todas las preguntas y los contactos de soporte (ECOMM-85). */}
                    <p className="mt-6 text-center"><Link href="/help" className="text-sm font-medium underline underline-offset-4">{t('faq.more')}</Link></p>
                </div>
            </section>

            {primaryCollection && (
                <RelatedProducts
                    collectionSlug={primaryCollection.slug}
                    currentProductId={product.id}
                />
            )}
        </>
    );
}
