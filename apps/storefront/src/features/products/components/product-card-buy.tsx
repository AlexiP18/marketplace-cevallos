'use client';

import {Suspense, use, useMemo, useState, type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {Ban, Check, ShoppingCart} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger} from '@/components/ui/popover';
import {ProductCardStock, ProductOptionChips, type ProductCardStockStatus} from '@/components/ui/product-card';
import {Link} from '@/platform/i18n/navigation';
import {Price} from '@/features/pricing/price';
import {catalogCart} from '@/features/catalog/actions';
import {useLoginRequired} from '@/features/authentication/login-required';
import {primeFeedback, playFeedback} from '@/features/shopping/preferences';
import {addToCart} from '@/features/products/add-to-cart';
import {getQuickAddProduct, type QuickAddProduct} from '@/features/products/quick-add';
import {getSelectableOptionIds} from '@/features/products/product-options';
import {orderLimit, quantityInCart} from '@/features/products/order-quantity';

/** Mismo umbral que la ficha (`orderLimit`): con 5 pares o menos, la tarjeta dice cuántos quedan. */
export const FEW_PAIRS = 5;

export function cardStockStatus(pairs: number): ProductCardStockStatus {
    return pairs <= 0 ? 'out-of-stock' : pairs <= FEW_PAIRS ? 'low-stock' : 'in-stock';
}

interface ProductCardBuyProps {
    productId: string;
    slug: string;
    name: string;
    /** Disponibilidad del buscador; se muestra mientras llegan las existencias al momento. */
    inStock: boolean;
    /** ECOMM-233: pares que se pueden comprar por producto, de `getProductCardStock`. */
    stock?: Promise<Record<string, number>>;
}

/**
 * Disponibilidad y botón «Elegir talla» de la tarjeta (ECOMM-233), con el panel del estilo «Product Card»: las
 * características que cambian entre variantes como grupos de radios, el precio de la combinación y «Agregar al carrito».
 */
export function ProductCardBuy({productId, slug, name, inStock, stock}: ProductCardBuyProps) {
    const t = useTranslations('Product');
    const indexed = <ProductCardStock status={inStock ? 'in-stock' : 'out-of-stock'} label={t(inStock ? 'inStock' : 'outOfStock')}/>;
    return <>
        {stock ? <Suspense fallback={indexed}><LiveStock stock={stock} productId={productId} fallback={indexed}/></Suspense> : indexed}
        <div className="relative z-[1] mt-auto">
            <QuickAdd slug={slug} name={name} inStock={inStock}/>
        </div>
    </>;
}

function LiveStock({stock, productId, fallback}: {stock: Promise<Record<string, number>>; productId: string; fallback: ReactNode}) {
    const t = useTranslations('Product');
    const pairs = use(stock)[String(productId)];
    if (pairs === undefined) return fallback;
    const status = cardStockStatus(pairs);
    return <ProductCardStock status={status} label={status === 'low-stock' ? t('fewLeft', {count: pairs}) : t(status === 'in-stock' ? 'inStock' : 'outOfStock')}/>;
}

function QuickAdd({slug, name, inStock}: {slug: string; name: string; inStock: boolean}) {
    const t = useTranslations('Product');
    const [open, setOpen] = useState(false);
    // ECOMM-245: el encabezado es fijo; el panel se abre debajo de él para no tapar el buscador ni el carrito.
    const [headerBottom, setHeaderBottom] = useState(0);
    const {requireLogin, dialog: loginDialog} = useLoginRequired();
    const product = useQuery({queryKey: ['quick-add', slug], queryFn: () => getQuickAddProduct(slug), enabled: open, staleTime: 30_000});

    if (!inStock) {
        return <Button variant="outline" disabled className="min-h-11 w-full">
            <Ban className="size-4" aria-hidden="true"/>{t('outOfStock')}<span className="sr-only">: {name}</span>
        </Button>;
    }

    return <>
        <Popover open={open} onOpenChange={next => {
            if (next) setHeaderBottom(document.querySelector('.header-main')?.getBoundingClientRect().bottom ?? 0);
            setOpen(next);
        }}>
            <PopoverTrigger render={<Button className="min-h-11 w-full font-semibold"/>}>
                <ShoppingCart className="size-4" aria-hidden="true"/>{t('chooseSize')}<span className="sr-only">: {name}</span>
            </PopoverTrigger>
            <PopoverContent align="start" collisionPadding={{top: headerBottom + 8, right: 8, bottom: 8, left: 8}} className="max-h-(--available-height) w-[min(20rem,calc(100vw-2rem))] gap-4 overflow-y-auto">
                <PopoverHeader>
                    <PopoverTitle className="line-clamp-2 text-base font-semibold">{name}</PopoverTitle>
                    <PopoverDescription>{t('quickAddHint')}</PopoverDescription>
                </PopoverHeader>
                {product.isPending ? <p role="status" aria-busy="true" className="text-sm text-muted-foreground">{t('quickAddLoading')}</p>
                    : product.isError || !product.data ? <div className="flex flex-col items-start gap-2">
                        <p role="alert" className="text-sm text-destructive">{t('quickAddLoadError')}</p>
                        <Button variant="outline" size="sm" onClick={() => void product.refetch()}>{t('retry')}</Button>
                    </div>
                    : <QuickAddForm product={product.data} slug={slug} onLoginRequired={() => {
                        setOpen(false);
                        requireLogin();
                    }}/>}
            </PopoverContent>
        </Popover>
        {loginDialog}
    </>;
}

function QuickAddForm({product, slug, onLoginRequired}: {product: QuickAddProduct; slug: string; onLoginRequired: () => void}) {
    const t = useTranslations('Product');
    const queryClient = useQueryClient();
    // Estado propio y no `useTransition`: la acción actualiza el carrito (`updateTag`) y la transición seguiría pendiente
    // hasta que la página termine de volver a renderizarse, con el par ya agregado.
    const [isPending, setPending] = useState(false);
    const [added, setAdded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Las características con una sola opción ya están elegidas: no hay nada que decidir (como en el original).
    const [selected, setSelected] = useState<Record<string, string>>(() => Object.fromEntries(
        product.optionGroups.filter(group => group.options.length === 1).map(group => [group.id, group.options[0]!.id]),
    ));
    const choices = product.optionGroups.filter(group => group.options.length > 1);
    const selectable = useMemo(() => getSelectableOptionIds(product.variants, product.optionGroups, selected), [product, selected]);
    const variant = product.variants.length === 1 ? product.variants[0]
        : Object.keys(selected).length === product.optionGroups.length
            ? product.variants.find(v => Object.values(selected).every(id => v.options.some(option => option.id === id)))
            : undefined;
    const missing = choices.find(group => !selected[group.id]);
    const soldOut = !!variant && variant.stockLevel === 'OUT_OF_STOCK';

    const cart = useQuery({queryKey: ['catalog-cart'], queryFn: catalogCart});
    const inCart = quantityInCart(cart.data?.lines, variant?.id);
    const limit = orderLimit(variant?.saleableQuantity, inCart);
    const canAdd = !!variant && !soldOut && !limit.cartHasAll;

    const choose = (groupId: string, optionId: string) => {
        setSelected(current => ({...current, [groupId]: optionId}));
        setAdded(false);
        setError(null);
    };

    const add = async () => {
        if (!variant || !canAdd || isPending) return;
        primeFeedback();
        setError(null);
        setPending(true);
        try {
            const result = await addToCart(variant.id, 1);
            if (!result.success && result.requiresLogin) {
                onLoginRequired();
                return;
            }
            void queryClient.invalidateQueries({queryKey: ['catalog-cart']});
            if (result.success && result.limited) {
                playFeedback('error');
                toast.warning(t('limitedTitle', {count: result.limited}), {description: t('limitedDescription', {count: result.limited, name: product.name})});
                void queryClient.invalidateQueries({queryKey: ['quick-add', slug]});
                return;
            }
            if (result.success) {
                setAdded(true);
                playFeedback('success');
                toast.success(t('addedToCartMessage'), {description: t('addedToCartDescription', {name: product.name})});
                return;
            }
            playFeedback('error');
            setError(result.error || t('errorAddToCart'));
            // Otro comprador se llevó el último par: se vuelven a pedir las existencias.
            if (result.soldOut) void queryClient.invalidateQueries({queryKey: ['quick-add', slug]});
        } catch {
            playFeedback('error');
            setError(t('errorAddToCart'));
        } finally {
            setPending(false);
        }
    };

    const prices = product.variants.map(v => v.priceWithTax);
    const detailQuery = new URLSearchParams(product.optionGroups.flatMap(group => {
        const option = group.options.find(o => o.id === selected[group.id]);
        return option && group.options.length > 1 ? [[group.code, option.code]] : [];
    })).toString();

    return <div className="flex flex-col gap-4">
        {choices.map(group => <ProductOptionChips key={group.id} legend={group.name} name={`${slug}-${group.id}`} value={selected[group.id]}
            onChange={value => choose(group.id, value)} unavailableLabel={option => t('optionSoldOut', {option})}
            options={group.options.map(option => ({value: option.id, label: option.name, available: selectable.has(option.id)}))}/>)}

        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="text-lg font-semibold tabular-nums">
                {variant ? <Price value={variant.priceWithTax} currencyCode={product.currencyCode}/> : <>
                    {Math.min(...prices) !== Math.max(...prices) && <span className="mr-1 text-xs font-normal text-muted-foreground">{t('from')}</span>}
                    <Price value={Math.min(...prices)} currencyCode={product.currencyCode}/>
                </>}
            </p>
            {variant && (limit.cartHasAll && !soldOut
                ? <p className="text-xs font-medium" role="status">{t('cartHasAll', {count: inCart})}</p>
                : <ProductCardStock status={soldOut ? 'out-of-stock' : limit.few ? 'low-stock' : 'in-stock'}
                    label={soldOut ? t('outOfStock') : limit.few ? t('fewLeft', {count: limit.remaining}) : t('inStock')}/>)}
        </div>

        <div className="flex flex-col gap-2">
            {/* Cargar no es deshabilitar (reglas de componentes): mientras agrega, el botón queda igual y anuncia `aria-busy`. */}
            <Button className="min-h-11 w-full font-semibold" variant={canAdd || isPending ? 'default' : 'outline'}
                    disabled={!canAdd && !isPending} aria-busy={isPending || undefined} onClick={() => void add()} data-quick-add="">
                {added && !isPending ? <Check className="size-4" aria-hidden="true"/> : <ShoppingCart className="size-4" aria-hidden="true"/>}
                {isPending ? t('adding')
                    : missing ? t('chooseGroup', {group: missing.name.toLowerCase()})
                        : soldOut ? t('outOfStock')
                            : limit.cartHasAll ? t('allInCart')
                                : added ? t('addedToCart') : t('addToCart')}
            </Button>
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
            <span role="status" className="sr-only">{isPending ? t('adding') : added ? t('addedToCartDescription', {name: product.name}) : ''}</span>
            <Link href={detailQuery ? `/product/${slug}?${detailQuery}` : `/product/${slug}`}
                  className="inline-flex min-h-11 items-center self-start rounded text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                {t('quickAddDetails')}
            </Link>
        </div>
    </div>;
}
