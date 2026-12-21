import {CartMutation} from '../components/cart-mutation';
import {ProductImage} from '@/components/product-image';
import { Link } from '@/platform/i18n/navigation';
import {Button} from '@/components/ui/button';
import {Minus, Plus, X} from 'lucide-react';
import {Price} from '@/features/pricing/price';
import {removeFromCart, adjustQuantity} from './actions';
import {getTranslations} from 'next-intl/server';

type ActiveOrder = {
    id: string;
    currencyCode: string;
    lines: Array<{
        id: string;
        quantity: number;
        unitPriceWithTax: number;
        linePriceWithTax: number;
        productVariant: {
            id: string;
            name: string;
            sku: string;
            product: {
                name: string;
                slug: string;
                featuredAsset?: {
                    preview: string;
                } | null;
            };
        };
    }>;
};

export async function CartItems({activeOrder}: { activeOrder: ActiveOrder | null }) {
    const t = await getTranslations('Cart');
    if (!activeOrder || activeOrder.lines.length === 0) {
        return (
            <div className="container mx-auto px-4 py-16">
                <div className="text-center">
                    <h2 className="text-3xl font-medium mb-4">{t('empty')}</h2>
                    <p className="text-muted-foreground mb-8">
                        {t('emptyMessage')}
                    </p>
                    <Button render={<Link href="/" />} nativeButton={false}>{t('continueShopping')}</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="lg:col-span-2 divide-y divide-border">
            {activeOrder.lines.map((line) => (
                <div
                    key={line.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 p-4 sm:flex sm:gap-4 first:rounded-t-xl last:rounded-b-xl border-x first:border-t last:border-b bg-card transition-colors duration-200 hover:bg-muted/30"
                >
                    {line.productVariant.product.featuredAsset && (
                        <Link
                            href={`/product/${line.productVariant.product.slug}`}
                            className="flex-shrink-0"
                        >
                            <ProductImage
                                src={line.productVariant.product.featuredAsset.preview}
                                alt={line.productVariant.name}
                                width={120}
                                height={120}
                                className="size-20 rounded-xl object-contain bg-white p-1.5 sm:size-[120px] sm:p-2"
                            />
                        </Link>
                    )}

                    <div className="contents sm:block sm:flex-grow sm:min-w-0">
                        <div className={line.productVariant.product.featuredAsset ? 'min-w-0' : 'col-span-2 min-w-0'}>
                        <Link
                            href={`/product/${line.productVariant.product.slug}`}
                            className="font-semibold hover:underline block"
                        >
                            {line.productVariant.product.name}
                        </Link>
                        {line.productVariant.name !== line.productVariant.product.name && (
                            <p className="text-sm text-muted-foreground mt-1">
                                {line.productVariant.name}
                            </p>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere] sm:text-sm">
                            {t('sku', {sku: line.productVariant.sku})}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1 sm:hidden">
                            <Price value={line.unitPriceWithTax} currencyCode={activeOrder.currencyCode}/> {t('each')}
                        </p>
                        </div>

                        <div className="col-span-2 flex items-center gap-2 sm:mt-4 sm:gap-3">
                            <div className="flex items-center gap-1 border rounded-full bg-muted/50">
                                <CartMutation
                                    action={async () => {
                                        'use server';
                                        return adjustQuantity(line.id, Math.max(1, line.quantity - 1));
                                    }}
                                >
                                    <Button
                                        type="submit"
                                        variant="ghost"
                                        size="icon"
                                        className="h-9 w-9 rounded-full transition-all duration-200 hover:bg-background"
                                        aria-label={t('decreaseQuantity', {name: line.productVariant.name})}
                                        disabled={line.quantity <= 1}
                                    >
                                        <Minus className="h-4 w-4"/>
                                    </Button>
                                </CartMutation>

                                <span className="w-8 text-center font-semibold tabular-nums transition-all duration-200 sm:w-10">{line.quantity}</span>

                                <CartMutation
                                    action={async () => {
                                        'use server';
                                        return adjustQuantity(line.id, line.quantity + 1);
                                    }}
                                >
                                    <Button
                                        type="submit"
                                        variant="ghost"
                                        size="icon"
                                        className="h-9 w-9 rounded-full transition-all duration-200 hover:bg-background"
                                        aria-label={t('increaseQuantity', {name: line.productVariant.name})}
                                    >
                                        <Plus className="h-4 w-4" aria-hidden="true"/>
                                    </Button>
                                </CartMutation>
                            </div>

                            <CartMutation
                                action={async () => {
                                    'use server';
                                    return removeFromCart(line.id);
                                }}
                            >
                                <Button
                                    type="submit"
                                    variant="ghost"
                                    size="icon"
                                    className="h-9 w-9 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors duration-200"
                                    aria-label={t('removeProduct', {name: line.productVariant.name})}
                                >
                                    <X className="h-5 w-5"/>
                                </Button>
                            </CartMutation>

                            <div className="sm:hidden ml-auto">
                                <p className="whitespace-nowrap text-base font-semibold tabular-nums">
                                    <Price value={line.linePriceWithTax}
                                           currencyCode={activeOrder.currencyCode}/>
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="hidden sm:block text-right flex-shrink-0">
                        <p className="font-semibold text-lg">
                            <Price value={line.linePriceWithTax} currencyCode={activeOrder.currencyCode}/>
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                            <Price value={line.unitPriceWithTax} currencyCode={activeOrder.currencyCode}/> {t('each')}
                        </p>
                    </div>
                </div>
            ))}
        </div>
    );
}
