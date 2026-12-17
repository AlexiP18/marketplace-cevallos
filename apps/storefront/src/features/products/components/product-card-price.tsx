import {useTranslations} from 'next-intl';
import type {ResultOf} from '@/platform/vendure/graphql';
import type {ProductCardFragment} from '@/features/products/graphql';
import {Price} from '@/features/pricing/price';
import {campaignPrice} from '@/features/campaigns/pricing';

/**
 * Precio de un producto del buscador: «Desde» solo cuando sus variantes tienen precios distintos. Con la campaña de
 * temporada de su taller (ECOMM-235), el precio normal tachado y el precio con descuento, que es el que cobra el carrito.
 */
export function ProductCardPrice({product, discountPercent}: {product: ResultOf<typeof ProductCardFragment>; discountPercent?: number | null}) {
    const t = useTranslations('Product');
    const price = product.priceWithTax;
    const value = price.__typename === 'SinglePrice' ? price.value : price.__typename === 'PriceRange' ? price.min : null;
    if (value == null) return null;
    const from = price.__typename === 'PriceRange' && price.min !== price.max
        && <span className="mr-1 text-xs font-normal text-muted-foreground">{t('from')}</span>;
    if (!discountPercent) return <>{from}<Price value={value} currencyCode={product.currencyCode}/></>;
    return <>
        {from}
        <span className="sr-only">{t('campaignPrice')}: </span>
        <Price value={campaignPrice(value, discountPercent)} currencyCode={product.currencyCode}/>
        <span className="ml-2 text-sm font-normal text-muted-foreground line-through decoration-1">
            <span className="sr-only">{t('campaignRegularPrice')}: </span>
            <Price value={value} currencyCode={product.currencyCode}/>
        </span>
    </>;
}
