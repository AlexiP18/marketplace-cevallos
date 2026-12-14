import {useTranslations} from 'next-intl';
import type {ResultOf} from '@/platform/vendure/graphql';
import type {ProductCardFragment} from '@/features/products/graphql';
import {Price} from '@/features/pricing/price';

/** Precio de un producto del buscador: «Desde» solo cuando sus variantes tienen precios distintos. */
export function ProductCardPrice({product}: {product: ResultOf<typeof ProductCardFragment>}) {
    const t = useTranslations('Product');
    const price = product.priceWithTax;
    if (price.__typename === 'SinglePrice') return <Price value={price.value} currencyCode={product.currencyCode}/>;
    if (price.__typename !== 'PriceRange') return null;
    return <>
        {price.min !== price.max && <span className="text-xs font-normal text-muted-foreground mr-1">{t('from')}</span>}
        <Price value={price.min} currencyCode={product.currencyCode}/>
    </>;
}
