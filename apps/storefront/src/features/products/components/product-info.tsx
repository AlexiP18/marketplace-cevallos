'use client';

import {primeFeedback, playFeedback} from '@/features/shopping/preferences';
import {SaveProductButton} from '@/features/shopping/widgets';
import {ProductDescription} from '@/features/products/components/product-description';
import {clampQuantity, MAX_ORDER_QUANTITY, orderLimit, quantityInCart} from '@/features/products/order-quantity';
import {catalogCart} from '@/features/catalog/actions';

import {useEffect, useMemo, useRef, useState, useTransition} from 'react';
import {useSearchParams} from 'next/navigation';
import {usePathname, useRouter} from '@/platform/i18n/navigation';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group';
import {Separator} from '@/components/ui/separator';
import {ShoppingCart, CheckCircle2, Minus, Plus, Ruler, Palette, Layers, Footprints, Tag, RotateCcw, type LucideIcon} from 'lucide-react';
import {optionGroupKind, swatchBackground, swatchColors, type OptionColor, type OptionGroupKind} from '@/features/products/option-visuals';
import {addToCart} from '@/features/products/add-to-cart';
import {useLoginRequired} from '@/features/authentication/login-required';
import {toast} from 'sonner';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {Price} from '@/features/pricing/price';
import {useLocale, useTranslations} from 'next-intl';
import {SizeGuidePanel} from '@/features/products/size-guide-panel';
import {formatCm, isSizeOptionGroup, lengthForSize, normalizeSize, type ProductSizeChart} from '@/features/products/size-guide';
import {getSelectableOptionIds, toggleOption} from '@/features/products/product-options';
import type {ProductWhatsappContact} from '@/features/seller/workshops/contact';

interface ProductInfoProps {
    product: {
        id: string;
        name: string;
        slug: string;
        description: string;
        assets?: Array<{preview: string}>;
        variants: Array<{
            id: string;
            name: string;
            sku: string;
            priceWithTax: number;
            stockLevel: string;
            /** ECOMM-225: pares que se pueden comprar ahora; sin dato, el servidor valida al agregar. */
            saleableQuantity?: number | null;
            options: Array<{
                id: string;
                code: string;
                name: string;
                groupId: string;
                group: {
                    id: string;
                    code: string;
                    name: string;
                };
            }>;
        }>;
        optionGroups: Array<{
            id: string;
            code: string;
            name: string;
            options: Array<{
                id: string;
                code: string;
                name: string;
            }>;
        }>;
    };
    searchParams: { [key: string]: string | string[] | undefined };
    currencyCode: string;
    /** Tabla de tallas del taller (ECOMM-73); null si no la publicó. */
    sizeChart?: ProductSizeChart | null;
    /** Colores registrados de las opciones de color, por id de opción (ECOMM-74). */
    optionColors?: Record<string, OptionColor[]>;
    /** WhatsApp del taller, para preguntar por otros números desde «Mide tu pie» (ECOMM-153). */
    whatsapp?: ProductWhatsappContact | null;
}

/** Ícono de cada característica en la ficha (ECOMM-74). */
const GROUP_ICONS: Record<OptionGroupKind, LucideIcon> = {size: Ruler, color: Palette, upper: Layers, sole: Footprints, other: Tag};

export function ProductInfo({product, searchParams, currencyCode, sizeChart = null, optionColors = {}, whatsapp = null}: ProductInfoProps) {
    const t = useTranslations('Product');
    const locale = useLocale();
    const pathname = usePathname();
    const router = useRouter();
    const currentSearchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();
    const queryClient = useQueryClient();
    const {requireLogin, dialog: loginDialog} = useLoginRequired();
    const [isAdded, setIsAdded] = useState(false);

    // Initialize selected options from URL
    const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
        const initialOptions: Record<string, string> = {};

        // Load from URL search params
        product.optionGroups.forEach((group) => {
            const paramValue = searchParams[group.code];
            if (typeof paramValue === 'string') {
                // Find the option by code
                const option = group.options.find((opt) => opt.code === paramValue);
                if (option) {
                    initialOptions[group.id] = option.id;
                }
            }
        });

        return initialOptions;
    });

    // Find the matching variant based on selected options
    const selectedVariant = useMemo(() => {
        if (product.variants.length === 1) {
            return product.variants[0];
        }

        // If not all option groups have a selection, return null
        if (Object.keys(selectedOptions).length !== product.optionGroups.length) {
            return null;
        }

        // Find variant that matches all selected options
        return product.variants.find((variant) => {
            const variantOptionIds = variant.options.map((opt) => opt.id);
            const selectedOptionIds = Object.values(selectedOptions);
            return selectedOptionIds.every((optId) => variantOptionIds.includes(optId));
        });
    }, [selectedOptions, product.variants, product.optionGroups]);

    // Opciones con existencias compatibles con lo ya elegido; las demás se muestran desactivadas (ECOMM-112).
    const selectableOptionIds = useMemo(
        () => getSelectableOptionIds(product.variants, product.optionGroups, selectedOptions),
        [product.variants, product.optionGroups, selectedOptions],
    );

    /** `replace`: tras agregar al carrito no se deja en el historial una entrada con la selección anterior (ECOMM-241). */
    const clearSelection = (mode: 'push' | 'replace' = 'push') => {
        setSelectedOptions({});
        const params = new URLSearchParams(currentSearchParams);
        product.optionGroups.forEach((group) => params.delete(group.code));
        const query = params.toString();
        router[mode](query ? `${pathname}?${query}` : pathname, {scroll: false});
    };
    const optionsRef = useRef<HTMLDivElement>(null);
    const addButtonRef = useRef<HTMLButtonElement>(null);

    const [quantity, setQuantity] = useState(1);

    useEffect(() => {
        setQuantity(1);
    }, [selectedVariant?.id]);

    // ECOMM-225: el contador no pasa de los pares que quedan, descontando los que ya están en el carrito.
    const cart = useQuery({queryKey: ['catalog-cart'], queryFn: catalogCart});
    const inCart = quantityInCart(cart.data?.lines, selectedVariant?.id);
    const limit = orderLimit(selectedVariant?.saleableQuantity, inCart);
    useEffect(() => {
        setQuantity(current => clampQuantity(current, limit.remaining));
    }, [limit.remaining]);

    const handleOptionChange = (groupId: string, optionId: string) => {
        const deselecting = selectedOptions[groupId] === optionId;
        if (!deselecting && !selectableOptionIds.has(optionId)) return;
        // ECOMM-153: un segundo clic en la opción elegida la quita y libera las de las otras filas.
        setSelectedOptions((prev) => toggleOption(prev, groupId, optionId));

        // Find the option group and option to get their codes
        const group = product.optionGroups.find((g) => g.id === groupId);
        const option = group?.options.find((opt) => opt.id === optionId);

        if (group && option) {
            // Update URL with option code
            const params = new URLSearchParams(currentSearchParams);
            if (deselecting) params.delete(group.code);
            else params.set(group.code, option.code);
            const query = params.toString();
            router.push(query ? `${pathname}?${query}` : pathname, {scroll: false});
        }
    };

    const handleAddToCart = async () => {
        if (!selectedVariant || isPending) return;
        // ECOMM-241: se mira antes de esperar la respuesta; el botón conserva el foco mientras agrega.
        const hadFocus = document.activeElement === addButtonRef.current;

        primeFeedback();
        startTransition(async () => {
            const result = await addToCart(selectedVariant.id, quantity);

            if (!result.success && result.requiresLogin) {
                requireLogin();
                return;
            }
            if (result.success && result.limited) {
                // ECOMM-225: quedaban menos pares de los pedidos; Vendure agregó los que había.
                void queryClient.invalidateQueries({queryKey: ['catalog-cart']});
                playFeedback('error');
                toast.warning(t('limitedTitle', {count: result.limited}), {description: t('limitedDescription', {count: result.limited, name: product.name})});
                router.refresh();
                return;
            }
            if (result.success) {
                // ECOMM-115: el contador del encabezado se actualiza al instante, sin esperar su consulta periódica.
                void queryClient.invalidateQueries({queryKey: ['catalog-cart']});
                setIsAdded(true);
                playFeedback('success');
                toast.success(t('addedToCartMessage'), {
                    description: t('addedToCartDescription', {name: product.name}),
                });
                // ECOMM-241: agregado el par, las características se limpian para armar la siguiente selección. El botón
                // queda desactivado sin selección: si tenía el foco, este pasa a las características y no se pierde.
                clearSelection('replace');
                if (hadFocus) window.requestAnimationFrame(() => optionsRef.current?.focus());

                // Reset the added state after 2 seconds
                setTimeout(() => setIsAdded(false), 2000);
            } else {
                playFeedback('error');
                toast.error(t('errorTitle'), {
                    description: result.error || t('errorAddToCart'),
                });
                // ECOMM-171: otro comprador se llevó el último par; se vuelve a pedir la ficha con la disponibilidad real.
                if ('soldOut' in result && result.soldOut) router.refresh();
            }
        });
    };

    const isInStock = selectedVariant && selectedVariant.stockLevel !== 'OUT_OF_STOCK';
    const canAddToCart = selectedVariant && isInStock && limit.remaining > 0;
    const displayPrice = selectedVariant?.priceWithTax ?? (product.variants.length ? Math.min(...product.variants.map(v => v.priceWithTax)) : null);

    return (
        <div className="min-w-0 space-y-6 rounded-2xl border bg-card p-4 sm:p-7">
            {/* Product Title & Price */}
            <div className="relative space-y-2">
                <SaveProductButton product={{id: product.id, name: product.name, slug: product.slug, image: product.assets?.[0]?.preview}}/>
                <h1 className="pr-12 text-3xl md:text-4xl font-bold tracking-tight">{product.name}</h1>
                {displayPrice !== null && <p className="mt-3 text-3xl font-semibold tabular-nums">
                    {!selectedVariant && product.variants.length > 1 && <span className="mr-2 text-sm font-normal text-muted-foreground">{t('from')}</span>}
                    <Price value={displayPrice} currencyCode={currencyCode}/>
                </p>}
                {!selectedVariant && displayPrice !== null && <p className="text-xs text-muted-foreground">{t('priceHint')}</p>}
            </div>

            <Separator />

            {/* Product Description */}
            <ProductDescription html={product.description}/>

            {/* Option Groups */}
            {product.optionGroups.length > 0 && (
                <div ref={optionsRef} tabIndex={-1} aria-label={t('optionsRegion')} data-product-options className="space-y-5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                    {product.optionGroups.map((group) => (
                        <fieldset key={group.id} className="min-w-0 space-y-3">
                            <legend className="flex items-center gap-2 text-base font-semibold">
                                {(() => { const Icon = GROUP_ICONS[optionGroupKind(group.code)]; return <Icon className="size-5 text-primary" aria-hidden="true"/>; })()}
                                {group.name}
                            </legend>
                            {/* Al elegir el número se recuerda medir el pie: cada taller usa su propia horma (ECOMM-73). */}
                            {isSizeOptionGroup(group.code) && <SizeGuidePanel
                                chart={sizeChart}
                                whatsapp={whatsapp}
                                productName={product.name}
                                availableSizes={group.options.map(option => normalizeSize(option.name))}
                                soldOutSizes={group.options.filter(option => !selectableOptionIds.has(option.id)).map(option => normalizeSize(option.name))}
                                onPick={size => {
                                    const option = group.options.find(item => normalizeSize(item.name) === size);
                                    if (option) handleOptionChange(group.id, option.id);
                                }}/>}
                            <RadioGroup
                                value={selectedOptions[group.id] || ''}
                                onValueChange={(value) => handleOptionChange(group.id, value)}
                            >
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                                    {group.options.map((option) => {
                                        const unavailable = !selectableOptionIds.has(option.id);
                                        return (
                                        <div key={option.id} className="min-w-0">
                                            <RadioGroupItem
                                                value={option.id}
                                                id={option.id}
                                                disabled={unavailable}
                                                onKeyDown={(event) => {
                                                    // Con el teclado, Espacio o Intro sobre la opción elegida también la quita.
                                                    if ((event.key === ' ' || event.key === 'Enter') && selectedOptions[group.id] === option.id) {
                                                        event.preventDefault();
                                                        handleOptionChange(group.id, option.id);
                                                    }
                                                }}
                                                aria-describedby={unavailable ? `${option.id}-unavailable` : undefined}
                                                className="peer sr-only"
                                            />
                                            <Label
                                                htmlFor={option.id}
                                                data-unavailable={unavailable || undefined}
                                                title={selectedOptions[group.id] === option.id ? t('optionDeselectHint') : undefined}
                                                onClick={(event) => {
                                                    // Un radio elegido no avisa del segundo clic: se quita aquí.
                                                    if (selectedOptions[group.id] !== option.id) return;
                                                    event.preventDefault();
                                                    handleOptionChange(group.id, option.id);
                                                }}
                                                className="relative flex items-center justify-center rounded-lg border-2 border-muted bg-popover px-2.5 sm:px-4 py-3 text-center break-words text-sm font-medium hover:bg-accent hover:text-accent-foreground peer-data-[checked]:border-primary peer-data-[checked]:ring-2 peer-data-[checked]:ring-primary/20 peer-data-[checked]:bg-primary/5 cursor-pointer transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring data-[unavailable]:cursor-not-allowed data-[unavailable]:border-dashed data-[unavailable]:bg-muted/40 data-[unavailable]:text-muted-foreground data-[unavailable]:opacity-60 data-[unavailable]:line-through data-[unavailable]:hover:bg-muted/40 data-[unavailable]:hover:text-muted-foreground"
                                            >
                                                {(() => {
                                                    if (optionGroupKind(group.code) === 'color') {
                                                        // Círculo con el color de la opción; si no se reconoce, solo el nombre.
                                                        const background = swatchBackground(swatchColors(option.name, optionColors[option.id]));
                                                        return <span className="flex items-center gap-2">
                                                            {background && <span className="size-5 shrink-0 rounded-full border border-foreground/25 shadow-inner" style={{background}} aria-hidden="true"/>}
                                                            <span>{option.name}</span>
                                                        </span>;
                                                    }
                                                    const length = isSizeOptionGroup(group.code) ? lengthForSize(sizeChart, option.name) : null;
                                                    return length ? <span className="flex flex-col items-center leading-tight">
                                                        <span>{option.name}</span>
                                                        <span className="text-[11px] font-normal text-muted-foreground">{t(sizeChart?.isReference ? 'sizeLengthApprox' : 'sizeLength', {length: formatCm(length, locale)})}</span>
                                                    </span> : option.name;
                                                })()}
                                                {unavailable && <span id={`${option.id}-unavailable`} className="absolute -top-2 right-1 rounded bg-background px-1 text-[10px] font-semibold uppercase not-italic text-muted-foreground no-underline [text-decoration:none]">
                                                    {t('optionUnavailable')}
                                                </span>}
                                            </Label>
                                        </div>
                                        );
                                    })}
                                </div>
                            </RadioGroup>
                        </fieldset>
                    ))}
                </div>
            )}

            {Object.keys(selectedOptions).length > 0 && product.optionGroups.length > 1 && (
                <Button type="button" variant="link" size="sm" className="h-auto gap-1.5 px-0" onClick={() => clearSelection()}>
                    <RotateCcw className="size-4" aria-hidden="true"/>
                    {t('clearSelection')}
                </Button>
            )}
            {Object.keys(selectedOptions).length === product.optionGroups.length && !selectedVariant && <p role="status" className="text-sm text-destructive">{t('unavailableCombination')}</p>}
            {/* Stock Status */}
            {selectedVariant && (
                <div className="text-sm">
                    {isInStock && limit.cartHasAll ? (
                        <p className="font-medium" role="status" data-cart-has-all>{t('cartHasAll', {count: inCart})}</p>
                    ) : isInStock ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-green-700 dark:text-green-400">
                            <span className="h-2 w-2 rounded-full bg-green-700 dark:bg-green-400" />
                            {limit.few ? t('fewLeft', {count: limit.remaining}) : t('inStock')}
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 text-destructive font-medium">
                            <span className="h-2 w-2 rounded-full bg-destructive" />
                            {t('outOfStock')}
                        </span>
                    )}
                </div>
            )}

            {/* Add to Cart Button */}
            <div className="pt-2 space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{t('quantity')}</span>
                    <div className="inline-flex items-center gap-1 rounded-lg border bg-background p-1">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('decreaseQuantity')}
                            disabled={!canAddToCart || isPending || quantity <= 1}
                            onClick={() => setQuantity(current => Math.max(1, current - 1))}
                        >
                            <Minus className="size-4" aria-hidden="true"/>
                        </Button>
                        <span className="w-10 text-center font-semibold tabular-nums">{quantity}</span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('increaseQuantity')}
                            disabled={!canAddToCart || isPending || quantity >= Math.min(MAX_ORDER_QUANTITY, limit.remaining)}
                            onClick={() => setQuantity(current => Math.min(MAX_ORDER_QUANTITY, limit.remaining, current + 1))}
                        >
                            <Plus className="size-4" aria-hidden="true"/>
                        </Button>
                    </div>
                </div>
                <Button
                    ref={addButtonRef}
                    size="lg"
                    className="w-full h-12 text-base font-semibold rounded-lg"
                    // Cargar no es deshabilitar (reglas de componentes): mientras agrega, el botón sigue activo y anuncia `aria-busy`.
                    disabled={!canAddToCart && !isPending}
                    aria-busy={isPending || undefined}
                    onClick={handleAddToCart}
                >
                    {isAdded ? (
                        <>
                            <CheckCircle2 className="mr-2 h-5 w-5"/>
                            {t('addedToCart')}
                        </>
                    ) : (
                        <>
                            <ShoppingCart className="mr-2 h-5 w-5"/>
                            {isPending
                                ? t('adding')
                                : !selectedVariant && product.optionGroups.length > 0
                                    ? t('selectOptions')
                                    : !isInStock
                                        ? t('outOfStock')
                                        : limit.cartHasAll
                                            ? t('allInCart')
                                            : t('addToCart')}
                        </>
                    )}
                </Button>
                {canAddToCart && quantity >= limit.remaining && limit.remaining < MAX_ORDER_QUANTITY && <p className="text-xs text-muted-foreground" aria-live="polite" data-quantity-max>{t('maxReached', {count: limit.remaining})}</p>}
                {loginDialog}
            </div>

            {/* SKU */}
            {selectedVariant && (
                <div className="text-xs text-muted-foreground">
                    {t('sku', {sku: selectedVariant.sku})}
                </div>
            )}
        </div>
    );
}
