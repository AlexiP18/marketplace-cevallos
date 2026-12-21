import {ProductImage} from '@/components/product-image';
import {FragmentOf, readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';
import {Suspense} from "react";
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';
import {SaveProductButton} from '@/features/shopping/widgets';
import {ProductWhatsappButton} from '@/features/seller/workshops/product-whatsapp';
import type {ProductWhatsappContact} from '@/features/seller/workshops/contact';
import type {ProductCardWorkshop} from '@/features/seller/workshops/data';
import {Store} from 'lucide-react';
import {BackgroundGradient} from '@/components/ui/background-gradient';
import {ProductCardMedia, productCardSurface} from '@/components/ui/product-card';
import {cn} from '@/lib/utils';
import {ProductCardPrice} from './product-card-price';
import {ProductCardBuy} from './product-card-buy';
import type {CardCampaign} from '@/features/campaigns/pricing';
import {BadgePercent} from 'lucide-react';

interface ProductCardProps {
    product: FragmentOf<typeof ProductCardFragment>;
    preload?: boolean;
    horizontal?: boolean;
    /** WhatsApp del taller dueño (ECOMM-72); sin él, la tarjeta no muestra el botón. */
    whatsapp?: ProductWhatsappContact | null;
    /** Taller dueño (ECOMM-117): enlace a su página sobre el nombre del producto. */
    workshop?: ProductCardWorkshop | null;
    /** ECOMM-233: pares que se pueden comprar por producto; sin él, la tarjeta muestra lo del buscador. */
    stock?: Promise<Record<string, number>>;
    /** ECOMM-235: campaña de temporada del taller dueño; con ella, el precio con descuento y su etiqueta. */
    campaign?: CardCampaign | null;
}

/**
 * Tarjeta de producto con el estilo «Product Card» (ECOMM-231): foto 4:3, taller, nombre, precio, disponibilidad y el
 * botón principal a lo ancho. El nombre es el enlace a la ficha y se extiende sobre toda la tarjeta (`after:inset-0`),
 * así la foto también la abre; el taller, guardar, «Elegir talla» (ECOMM-233) y WhatsApp quedan encima y siguen siendo
 * controles propios. Al pasar el cursor o enfocar, el borde se ilumina con `BackgroundGradient`.
 */
export function ProductCard({product: productProp, preload, horizontal = false, whatsapp, workshop, stock, campaign}: ProductCardProps) {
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
                <ProductImage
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
                    <Link href={`/product/${product.slug}`} data-card-link=""
                          className="rounded-sm underline-offset-2 hover:underline focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">
                        {product.productName}
                    </Link>
                </h3>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Suspense fallback={<div className="h-7 w-28 rounded bg-muted"></div>}>
                    <p className="text-lg font-semibold tracking-tight tabular-nums sm:text-xl">
                        <ProductCardPrice product={product} discountPercent={campaign?.percent}/>
                    </p>
                </Suspense>
                {campaign && <span data-card-campaign="" title={campaign.name}
                                   className="inline-flex min-h-6 items-center gap-1 rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground">
                    <BadgePercent className="size-3.5 shrink-0" aria-hidden="true"/>
                    <span aria-hidden="true">{t('campaignBadge', {percent: campaign.percent})}</span>
                    <span className="sr-only">{t('campaignBadgeLabel', {percent: campaign.percent, name: campaign.name})}</span>
                </span>}
            </div>
            <ProductCardBuy productId={String(product.productId)} slug={product.slug} name={product.productName} inStock={inStock} stock={stock}/>
            {whatsapp && <div className="relative z-[1]">
                <ProductWhatsappButton contact={whatsapp} productName={product.productName} productSlug={product.slug}/>
            </div>}
        </div>
        </article>
        </BackgroundGradient>
    );
}
