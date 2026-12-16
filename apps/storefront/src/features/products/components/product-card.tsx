import Image from 'next/image';
import {FragmentOf, readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';
import {Suspense} from "react";
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';
import {SaveProductButton} from '@/features/shopping/widgets';
import {ProductWhatsappButton} from '@/features/seller/workshops/product-whatsapp';
import type {ProductWhatsappContact} from '@/features/seller/workshops/contact';
import type {ProductCardWorkshop} from '@/features/seller/workshops/data';
import {ArrowRight, Store} from 'lucide-react';
import {BackgroundGradient} from '@/components/ui/background-gradient';
import {ProductCardMedia, ProductCardStock, productCardSurface} from '@/components/ui/product-card';
import {cn} from '@/lib/utils';
import {ProductCardPrice} from './product-card-price';

interface ProductCardProps {
    product: FragmentOf<typeof ProductCardFragment>;
    preload?: boolean;
    horizontal?: boolean;
    /** WhatsApp del taller dueño (ECOMM-72); sin él, la tarjeta no muestra el botón. */
    whatsapp?: ProductWhatsappContact | null;
    /** Taller dueño (ECOMM-117): enlace a su página sobre el nombre del producto. */
    workshop?: ProductCardWorkshop | null;
}

/**
 * Tarjeta de producto con el estilo «Product Card» (ECOMM-231): foto 4:3, taller, nombre, precio, disponibilidad y el
 * botón principal a lo ancho. El botón es el enlace a la ficha y se extiende sobre toda la tarjeta (`after:inset-0`),
 * así la foto y el nombre también la abren; el taller, guardar y WhatsApp quedan encima y siguen siendo controles
 * propios. Al pasar el cursor o enfocar, el borde se ilumina con `BackgroundGradient`.
 */
export function ProductCard({product: productProp, preload, horizontal = false, whatsapp, workshop}: ProductCardProps) {
    const t = useTranslations('Product');
    const product = readFragment(ProductCardFragment, productProp);
    // `inStock` viene del índice con `indexStockStatus: true`; el esquema de tipos de la tienda no lo trae (ECOMM-231).
    const inStock = product.inStock !== false;

    return (
        <BackgroundGradient className="h-full rounded-xl">
        <article className={cn('product-card group', productCardSurface, horizontal && 'md:flex-row')}>
        <SaveProductButton product={{id: product.productId, name: product.productName, slug: product.slug, image: product.productAsset?.preview}}/>
        <ProductCardMedia className={cn('aspect-[4/3] w-full shrink-0', horizontal && 'md:aspect-auto md:min-h-44 md:w-[45%]')}>
            {product.productAsset ? (
                <Image
                    src={product.productAsset.preview}
                    alt=""
                    fill
                    preload={preload}
                    className="object-contain p-4 transition-transform duration-300 ease-out motion-safe:group-hover:scale-105"
                    sizes="(max-width: 640px) calc(50vw - 1.5rem), (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                />
            ) : (
                <span className="absolute inset-0 grid place-items-center text-sm text-slate-600">{t('noImage')}</span>
            )}
        </ProductCardMedia>
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">
            <div className="flex min-w-0 flex-col gap-1">
                {workshop && <Link href={`/workshops/${workshop.workshopSlug}`} className="product-card-workshop relative z-[1] inline-flex min-h-6 max-w-full items-center gap-1 self-start rounded text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    <Store className="size-3.5 shrink-0" aria-hidden="true"/>
                    <span className="truncate">{workshop.workshopName}</span>
                    <span className="sr-only">{t('workshopLink')}</span>
                </Link>}
                <h3 className="line-clamp-2 min-h-10 text-sm font-medium leading-snug text-pretty sm:min-h-12 sm:text-base">
                    {product.productName}
                </h3>
            </div>
            <Suspense fallback={<div className="h-7 w-28 rounded bg-muted"></div>}>
                <p className="text-lg font-semibold tracking-tight tabular-nums sm:text-xl">
                    <ProductCardPrice product={product}/>
                </p>
            </Suspense>
            <ProductCardStock inStock={inStock} label={t(inStock ? 'inStock' : 'outOfStock')}/>
            <Link
                href={`/product/${product.slug}`}
                data-card-link=""
                className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-center text-sm font-semibold leading-tight text-primary-foreground transition-colors duration-150 hover:bg-primary/90 focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
            >
                {t('viewDetails')}<span className="sr-only">: {product.productName}</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true"/>
            </Link>
            {whatsapp && <div className="relative z-[1]">
                <ProductWhatsappButton contact={whatsapp} productName={product.productName} productSlug={product.slug}/>
            </div>}
        </div>
        </article>
        </BackgroundGradient>
    );
}
