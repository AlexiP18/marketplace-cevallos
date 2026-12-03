import {ImageResponse} from 'next/og';
import {cacheLife, cacheTag} from 'next/cache';
import {GetProductDetailQuery} from '@/features/products/graphql';
import {getDisplayOptionGroups} from '@/features/products/product-options';
import {getProductWorkshop} from '@/features/seller/workshops/data';
import {query} from '@/platform/vendure/api';
import {getActiveChannel} from '@/platform/vendure/channel';
import {
    OG_IMAGE_SIZE,
    fetchSafeDataUri,
    formatOgPrice,
    formatOgSizes,
    getOgCopy,
    truncateOgText,
} from './copy';

async function getCachedProductForOg(slug: string, locale: string, currencyCode: string) {
    'use cache';
    cacheLife('hours');
    cacheTag(`product-${slug}-${locale}-${currencyCode}`);
    cacheTag('products');
    const result = await query(GetProductDetailQuery, {slug}, {languageCode: locale, currencyCode});
    return result.data.product;
}

export default async function ProductOpenGraphImage({
    params,
}: {
    params: Promise<{locale: string; slug: string}>;
}) {
    const {locale, slug} = await params;
    const copy = getOgCopy(locale);

    let currencyCode = 'USD';
    try {
        const channel = await getActiveChannel();
        currencyCode = channel.defaultCurrencyCode || 'USD';
    } catch {
        currencyCode = 'USD';
    }

    const [product, workshop] = await Promise.all([
        getCachedProductForOg(slug, locale, currencyCode).catch(() => null),
        getProductWorkshop(slug, locale).catch(() => null),
    ]);

    const productTitle = truncateOgText(product?.name, 58) || copy.productFallbackName;
    const productDescription = truncateOgText(product?.description, 108) || copy.homeSubtitle;
    const workshopLabel = workshop?.businessName
        ? `${copy.workshopPrefix}: ${truncateOgText(workshop.businessName, 40)}`
        : copy.productEyebrow;

    const prices = (product?.variants ?? [])
        .map(variant => variant.priceWithTax)
        .filter((price): price is number => typeof price === 'number' && price > 0);
    const minPrice = prices.length ? Math.min(...prices) : null;
    const maxPrice = prices.length ? Math.max(...prices) : null;
    const priceLabel =
        minPrice === null
            ? copy.priceConsult
            : maxPrice !== null && maxPrice > minPrice
              ? `${copy.priceFrom} ${formatOgPrice(minPrice, currencyCode, locale)}`
              : formatOgPrice(minPrice, currencyCode, locale);

    const sizesLabel = product
        ? formatOgSizes(getDisplayOptionGroups(product), copy)
        : null;

    const photoUri = await fetchSafeDataUri(product?.assets?.[0]?.preview);

    return new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    backgroundColor: '#FAF8F5',
                    color: '#0F172A',
                    padding: '44px 52px',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottom: '1px solid #D7CEC1',
                        paddingBottom: '20px',
                    }}
                >
                    <div style={{display: 'flex', alignItems: 'center'}}>
                        <div
                            style={{
                                width: '14px',
                                height: '14px',
                                borderRadius: '4px',
                                backgroundColor: '#A04018',
                                marginRight: '12px',
                            }}
                        />
                        <span style={{fontSize: 26, fontWeight: 700}}>{copy.brand}</span>
                    </div>
                    <div
                        style={{
                            display: 'flex',
                            backgroundColor: '#0F172A',
                            color: '#FAF8F5',
                            borderRadius: '999px',
                            padding: '8px 18px',
                            fontSize: 17,
                            fontWeight: 600,
                        }}
                    >
                        {copy.hub}
                    </div>
                </div>

                <div
                    style={{
                        display: 'flex',
                        flex: 1,
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingTop: '24px',
                        paddingBottom: '24px',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            flex: 1,
                            paddingRight: '40px',
                        }}
                    >
                        <span
                            style={{
                                fontSize: 19,
                                fontWeight: 700,
                                color: '#A04018',
                                textTransform: 'uppercase',
                                letterSpacing: '0.08em',
                                marginBottom: '12px',
                            }}
                        >
                            {workshopLabel}
                        </span>
                        <div
                            style={{
                                display: 'flex',
                                fontSize: 48,
                                fontWeight: 700,
                                lineHeight: 1.1,
                                letterSpacing: '-0.025em',
                                color: '#0F172A',
                                marginBottom: '16px',
                            }}
                        >
                            {productTitle}
                        </div>
                        <div
                            style={{
                                display: 'flex',
                                fontSize: 22,
                                lineHeight: 1.4,
                                color: '#475569',
                                marginBottom: '28px',
                            }}
                        >
                            {productDescription}
                        </div>
                        <div style={{display: 'flex', alignItems: 'center', flexWrap: 'wrap'}}>
                            <div
                                style={{
                                    display: 'flex',
                                    backgroundColor: '#A04018',
                                    color: '#FAF8F5',
                                    borderRadius: '12px',
                                    padding: '12px 22px',
                                    fontSize: 28,
                                    fontWeight: 700,
                                    marginRight: '14px',
                                }}
                            >
                                {priceLabel}
                            </div>
                            {sizesLabel && (
                                <div
                                    style={{
                                        display: 'flex',
                                        backgroundColor: '#FFFFFF',
                                        border: '1px solid #D7CEC1',
                                        borderRadius: '12px',
                                        padding: '12px 18px',
                                        fontSize: 20,
                                        fontWeight: 600,
                                        color: '#0F172A',
                                    }}
                                >
                                    {sizesLabel}
                                </div>
                            )}
                        </div>
                    </div>

                    {photoUri ? (
                        <div
                            style={{
                                display: 'flex',
                                width: '400px',
                                height: '400px',
                                backgroundColor: '#FFFFFF',
                                border: '1px solid #D7CEC1',
                                borderRadius: '20px',
                                padding: '20px',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <img
                                src={photoUri}
                                alt=""
                                width={360}
                                height={360}
                                style={{
                                    width: '360px',
                                    height: '360px',
                                    objectFit: 'contain',
                                }}
                            />
                        </div>
                    ) : (
                        <div
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                width: '360px',
                                height: '320px',
                                backgroundColor: '#FFFFFF',
                                border: '1px solid #D7CEC1',
                                borderRadius: '20px',
                                padding: '28px',
                            }}
                        >
                            <span style={{fontSize: 17, fontWeight: 700, color: '#A04018', textTransform: 'uppercase'}}>
                                {copy.inStockLabel}
                            </span>
                            <div style={{display: 'flex', fontSize: 28, fontWeight: 700, lineHeight: 1.25}}>
                                {copy.noPhotoLabel}
                            </div>
                            <span style={{fontSize: 18, color: '#475569'}}>{copy.footerOrigin}</span>
                        </div>
                    )}
                </div>
            </div>
        ),
        OG_IMAGE_SIZE,
    );
}
