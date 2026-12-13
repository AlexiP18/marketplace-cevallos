import {Button} from '@/components/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {ShoppingBag, ClipboardList} from 'lucide-react';
import { Link } from '@/platform/i18n/navigation';
import {ProductImage} from '@/components/product-image';
import {InkStamp} from '@/components/ui/ink-stamp';
import {Receipt, ReceiptBarcode, ReceiptRow, ReceiptRule} from '@/components/ui/receipt';
import {formatDate} from '@/platform/i18n/format';
import {Price} from '@/features/pricing/price';
import {notFound} from 'next/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {query} from '@/platform/vendure/api';
import {graphql} from '@/platform/vendure/graphql';
import {ReservationCountdown, ReservationFloatingTimer} from '../reservation-countdown';

const GetOrderByCodeQuery = graphql(`
    query GetOrderByCode($code: String!) {
        orderByCode(code: $code) {
            id
            code
            state
            createdAt
            orderPlacedAt
            totalWithTax
            currencyCode
            lines {
                id
                productVariant {
                    id
                    name
                    product {
                        id
                        name
                        slug
                        featuredAsset {
                            id
                            preview
                        }
                    }
                }
                quantity
                linePriceWithTax
            }
            shippingAddress {
                fullName
                streetLine1
                streetLine2
                city
                province
                postalCode
                country
            }
        }
    }
`);

interface OrderConfirmationProps {
    paramsPromise: Promise<{ locale: string; code: string }>;
}

export async function OrderConfirmation({paramsPromise}: OrderConfirmationProps) {
    const {code} = await paramsPromise;
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'OrderConfirmation'});

    const {data} = await query(GetOrderByCodeQuery, {code}, {useAuthToken: true});
    const order = data.orderByCode;

    if (!order) {
        notFound();
    }

    return (
        <div className="container mx-auto px-4 py-16">
            <div className="max-w-3xl mx-auto">
                <ReservationCountdown orderCode={order.code} />
                <ReservationFloatingTimer orderCode={order.code} />
                <div className="text-center mb-10">
                    <div className="flex justify-center mb-6">
                        <InkStamp label={t('stamp')} caption={formatDate(order.orderPlacedAt ?? order.createdAt, 'short', locale)} tone="success" stampKey={`confirmed-${order.code}`} slamOnMount/>
                    </div>
                    <h1 className="text-3xl font-bold mb-2">{t('orderConfirmed')}</h1>
                    <p className="text-muted-foreground">
                        {t('thankYou')}{' '}
                        <span className="font-semibold text-foreground">{order.code}</span>
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                        {t('emailConfirmation')}
                    </p>
                </div>

                <section className="mb-8" aria-labelledby="confirmation-receipt">
                    <Receipt className="space-y-4">
                        <h2 id="confirmation-receipt" className="text-center font-display text-lg font-bold">{t('orderSummary')}</h2>
                        <ReceiptRule double/>
                        {order.lines.map((line) => (
                            <div key={line.id} className="flex gap-4 items-center">
                                {line.productVariant.product.featuredAsset && (
                                    <div className="flex-shrink-0">
                                        <ProductImage
                                            src={line.productVariant.product.featuredAsset.preview}
                                            alt={line.productVariant.name}
                                            width={80}
                                            height={80}
                                            className="rounded-lg bg-white p-1 object-contain h-20 w-20 object-center"
                                        />
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium">{line.productVariant.product.name}</p>
                                    {line.productVariant.name !== line.productVariant.product.name && (
                                        <p className="text-sm text-muted-foreground">
                                            {line.productVariant.name}
                                        </p>
                                    )}
                                    <p className="text-xs text-muted-foreground mt-0.5">{t('qty', {quantity: line.quantity})}</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-mono font-semibold tabular-nums">
                                        <Price value={line.linePriceWithTax} currencyCode={order.currencyCode}/>
                                    </p>
                                </div>
                            </div>
                        ))}
                        <ReceiptRule double/>
                        <ReceiptRow strong className="text-lg" label={t('total')} value={<Price value={order.totalWithTax} currencyCode={order.currencyCode}/>}/>
                        <ReceiptRule/>
                        <ReceiptBarcode code={order.code} className="pt-1"/>
                    </Receipt>
                </section>

                {order.shippingAddress && (
                    <Card className="mb-8">
                        <CardHeader>
                            <CardTitle>{t('shippingAddress')}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-medium">{order.shippingAddress.fullName}</p>
                            <p className="text-sm text-muted-foreground mt-1">
                                {order.shippingAddress.streetLine1}
                                {order.shippingAddress.streetLine2 && `, ${order.shippingAddress.streetLine2}`}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {order.shippingAddress.city}, {order.shippingAddress.province}{' '}
                                {order.shippingAddress.postalCode}
                            </p>
                            <p className="text-sm text-muted-foreground">{order.shippingAddress.country}</p>
                        </CardContent>
                    </Card>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                    <Button nativeButton={false} render={<Link href="/" />} className="flex-1" size="lg">
                        <ShoppingBag className="mr-2 h-4 w-4" />
                        {t('continueShopping')}
                    </Button>
                    <Button nativeButton={false} render={<Link href="/account/orders" />} variant="outline" className="flex-1" size="lg">
                        <ClipboardList className="mr-2 h-4 w-4" />
                        {t('viewOrders')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
