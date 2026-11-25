import Image from 'next/image';
import {FragmentOf, readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';
import {Price} from '@/features/pricing/price';
import {Suspense} from "react";
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';
import {SaveProductButton} from '@/features/shopping/widgets';
import {ProductWhatsappButton} from '@/features/seller/workshops/product-whatsapp';
import type {ProductWhatsappContact} from '@/features/seller/workshops/contact';
import type {ProductCardWorkshop} from '@/features/seller/workshops/data';
import {Store} from 'lucide-react';

interface ProductCardProps {
    product: FragmentOf<typeof ProductCardFragment>;
    preload?: boolean;
    horizontal?: boolean;
    /** WhatsApp del taller dueño (ECOMM-72); sin él, la tarjeta no muestra el botón. */
    whatsapp?: ProductWhatsappContact | null;
    /** Taller dueño (ECOMM-117): encabezado de la tarjeta con el enlace a su página. */
    workshop?: ProductCardWorkshop | null;
}

export function ProductCard({product: productProp, preload, horizontal = false, whatsapp, workshop}: ProductCardProps) {
    const t = useTranslations('Product');
    const product = readFragment(ProductCardFragment, productProp);

    return (
        <article className="product-card group relative">
        {workshop && <Link href={`/workshops/${workshop.workshopSlug}`} className="product-card-workshop flex min-h-11 items-center gap-1.5 rounded-t-xl border-b bg-muted/40 px-3 pr-14 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary sm:px-4">
            <Store className="size-3.5 shrink-0" aria-hidden="true"/>
            <span className="truncate">{workshop.workshopName}</span>
            <span className="sr-only">{t('workshopLink')}</span>
        </Link>}
        <SaveProductButton product={{id: product.productId, name: product.productName, slug: product.slug, image: product.productAsset?.preview}}/>
        <Link
            href={`/product/${product.slug}`}
            className={`block overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 ${horizontal ? 'md:grid md:grid-cols-[45%_55%] md:items-center' : ''}`}
            aria-label={product.productName}
        >
            <div className={`aspect-square relative bg-white overflow-hidden ${horizontal ? 'md:min-h-44' : ''}`}>
                {product.productAsset ? (
                    <Image
                        src={product.productAsset.preview}
                        alt={product.productName}
                        fill
                        preload={preload}
                        className="object-contain p-4 motion-safe:group-hover:scale-105 group-hover:opacity-90 transition-all duration-500"
                        sizes="(max-width: 640px) calc(50vw - 1.5rem), (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        {t('noImage')}
                    </div>
                )}
            </div>
            <div className="p-3 sm:p-4 space-y-2">
                <h3 className="min-h-10 text-sm font-medium leading-snug line-clamp-2 group-hover:text-primary transition-colors sm:text-base">
                    {product.productName}
                </h3>
                <Suspense fallback={<div className="h-8 w-36 rounded bg-muted"></div>}>
                    <p className="text-xl font-semibold tracking-tight tabular-nums">
                        {product.priceWithTax.__typename === 'PriceRange' ? (
                            product.priceWithTax.min !== product.priceWithTax.max ? (
                                <>
                                    <span className="text-xs font-normal text-muted-foreground mr-1">{t('from')}</span>
                                    <Price value={product.priceWithTax.min} currencyCode={product.currencyCode}/>
                                </>
                            ) : (
                                <Price value={product.priceWithTax.min} currencyCode={product.currencyCode}/>
                            )
                        ) : product.priceWithTax.__typename === 'SinglePrice' ? (
                            <Price value={product.priceWithTax.value} currencyCode={product.currencyCode}/>
                        ) : null}
                    </p>
                </Suspense>
                <p className="text-xs text-muted-foreground">{t('viewDetails')}</p>
            </div>
        </Link>
        {whatsapp && <div className="px-3 pb-3 sm:px-4 sm:pb-4">
            <ProductWhatsappButton contact={whatsapp} productName={product.productName} productSlug={product.slug}/>
        </div>}
        </article>
    );
}
