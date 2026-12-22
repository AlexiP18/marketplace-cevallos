'use client';

import {use, type ReactNode} from 'react';
import {ArrowUpRight, CalendarDays, ChevronLeft, CreditCard, MapPin, Package, Phone, ReceiptText, Store, Truck, Users} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from '@/components/ui/card';
import {Receipt, ReceiptBarcode, ReceiptRow, ReceiptRule} from '@/components/ui/receipt';
import {Badge} from '@/components/ui/badge';
import {ProductImage} from '@/components/product-image';
import {Link} from '@/platform/i18n/navigation';
import {Price} from '@/features/pricing/price';
import {OrderProgressBadge} from '@/features/orders/order-progress';
import {ReservationFloatingTimer} from '@/features/orders/reservation-countdown';
import {OrderPaymentPanel} from '@/features/checkout/order-payment';
import {formatDate, formatTime} from '@/platform/i18n/format';
import {useLocale, useTranslations} from 'next-intl';
import type {ResultOf} from '@/platform/vendure/graphql';
import type {GetOrderDetailQuery, OrderLineWorkshop, OrderProgress, OrderShippingDetail, OrderWorkshopWhatsapp} from '@/features/account/graphql';
import {linesByWorkshop, orderWorkshops, shippingCost, shippingParts} from '@/features/account/order-shipping.mjs';
import {whatsappPayHref, WhatsappPayLink, WhatsappPill} from '@/features/checkout/whatsapp-pay-link';
import {PaymentsConfirmed} from '@/features/orders/payment-notice';

type OrderByCode = NonNullable<ResultOf<typeof GetOrderDetailQuery>['orderByCode']>;
type OrderLineItem = OrderByCode['lines'][number];
type OrderDiscount = OrderByCode['discounts'][number];
type OrderPayment = NonNullable<OrderByCode['payments']>[number];
type OrderShippingLine = NonNullable<OrderByCode['shippingLines']>[number];
type OrderAddress = NonNullable<OrderByCode['shippingAddress']>;
type OrderExtras = {lines: Array<{id: string; marketplaceWorkshop: OrderLineWorkshop}>; marketplaceShippingDetails: OrderShippingDetail[]; marketplaceProgress?: OrderProgress; marketplaceWorkshopWhatsapp?: OrderWorkshopWhatsapp[]} | null;

interface OrderDetailProps {
    orderPromise: Promise<{ data: ResultOf<typeof GetOrderDetailQuery>; token?: string }>;
    extrasPromise?: Promise<OrderExtras>;
    paymentSentPromise?: Promise<boolean>;
    /** ECOMM-247: número de orden del cliente; null si el pedido no es suyo o no se pudo leer. */
    numberPromise?: Promise<number | null>;
}

const NO_NOTICE = Promise.resolve(false);
const NO_NUMBER = Promise.resolve<number | null>(null);
const NO_EXTRAS = Promise.resolve<OrderExtras>(null);
const PAYMENT_STATES = ['Created', 'Authorized', 'Settled', 'Declined', 'Cancelled', 'Error'] as const;
const PAYMENT_METHODS = ['transferencia-validada', 'paypal', 'payphone'] as const;

/** ECOMM-155: dato clave de la cabecera del pedido, con su ícono y etiqueta. */
function HeaderFact({icon, label, children}: {icon: ReactNode; label: string; children: ReactNode}) {
    return <div className="min-w-0 bg-card px-5 py-3">
        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="text-primary" aria-hidden="true">{icon}</span>{label}</dt>
        <dd className="mt-1 font-semibold tabular-nums">{children}</dd>
    </div>;
}

/** ECOMM-140: tarjeta lateral con ícono, para direcciones, envío y pago. */
function InfoCard({icon, title, children, testId}: {icon: ReactNode; title: string; children: ReactNode; testId: string}) {
    return (
        <Card data-order-card={testId}>
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true">{icon}</span>
                    {title}
                </CardTitle>
            </CardHeader>
            <CardContent className="text-sm">{children}</CardContent>
        </Card>
    );
}

function AddressBlock({address}: {address: OrderAddress}) {
    const place = [address.city, address.province].filter(Boolean).join(', ');
    return (
        <address className="space-y-1 not-italic">
            <p className="font-semibold">{address.fullName}</p>
            {address.company && <p className="text-muted-foreground">{address.company}</p>}
            <p className="break-words">{address.streetLine1}</p>
            {address.streetLine2 && <p className="break-words text-muted-foreground">{address.streetLine2}</p>}
            <p>{[place, address.postalCode].filter(Boolean).join(' ')}</p>
            {address.country && <p className="text-muted-foreground">{address.country}</p>}
            {address.phoneNumber && <p className="flex items-center gap-1.5 pt-1"><Phone className="size-3.5 text-muted-foreground" aria-hidden="true"/>{address.phoneNumber}</p>}
        </address>
    );
}

export function OrderDetail({orderPromise, extrasPromise = NO_EXTRAS, paymentSentPromise = NO_NOTICE, numberPromise = NO_NUMBER}: OrderDetailProps) {
    const {data} = use(orderPromise);
    const extras = use(extrasPromise);
    const paymentSent = use(paymentSentPromise);
    const orderNumber = use(numberPromise);
    const locale = useLocale();
    const t = useTranslations('Account');
    const order = data.orderByCode;

    if (!order) {
        return null;
    }
    const workshopInfo = new Map((extras?.lines ?? []).map(line => [line.id, line.marketplaceWorkshop ?? null]));
    const shippingDetails = extras?.marketplaceShippingDetails ?? [];
    const community = shippingDetails.some(detail => detail.community);
    // ECOMM-140: el pago y el plazo solo mientras el pedido espera el pago; con el pago confirmado no se repiten avisos.
    const awaitingPayment = order.state === 'ArrangingPayment';
    const pairs = order.lines.reduce((sum, line) => sum + line.quantity, 0);
    // ECOMM-166: los talleres como badges que abren su página; el envío con su costo y, si una promoción lo descuenta, el descuento.
    const workshops = orderWorkshops(order.lines.map((line: OrderLineItem) => workshopInfo.get(line.id)));
    const shipping = shippingCost(order, extras?.marketplaceShippingDetails ?? []);
    const carriers = [...new Set(shippingDetails.map(detail => detail.carrier))];
    // ECOMM-159: el envío comunitario como una sola parte con su costo total; los envíos por separado, uno por taller.
    const parts = shippingParts(shippingDetails);
    const turnHref = parts.community?.consolidator ? whatsappPayHref(parts.community.whatsapp, t('communityTurnMessage', {workshop: parts.community.consolidator, code: order.code})) : null;
    const lineGroups = linesByWorkshop(order.lines as OrderLineItem[], line => workshopInfo.get(line.id));
    // ECOMM-189: WhatsApp de cada taller, solo si lo publica en su página.
    const workshopWhatsapp = new Map((extras?.marketplaceWorkshopWhatsapp ?? []).map(item => [item.code, item.whatsapp]));
    const sameAddress = order.billingAddress && order.shippingAddress && JSON.stringify(order.billingAddress) === JSON.stringify(order.shippingAddress);
    // ECOMM-245: sin dirección de facturación el servidor devuelve el objeto con los campos vacíos; esa tarjeta no se muestra.
    const hasBilling = Boolean(order.billingAddress?.fullName || order.billingAddress?.streetLine1);

    return (
        <div>
            {/* ECOMM-155: cabecera con el código, la fecha y hora, el avance y los datos clave del pedido. */}
            <header className="mb-6 space-y-4">
                <Button render={<Link href="/account/orders" />} nativeButton={false} variant="ghost" size="sm">
                        <ChevronLeft className="h-4 w-4 mr-2"/>
                        {t('backToOrders')}
                </Button>
                <Card className="gap-0 overflow-hidden py-0" data-order-header>
                    {/* ECOMM-143: avance según lo que registra el taller (pago, alistamiento, despacho), sin recargar. ECOMM-166: el
                        avance de cada taller va en una fila debajo del título y la fecha. */}
                    <div className="border-b bg-muted/30 px-5 py-4">
                        <OrderProgressBadge code={order.code} initial={extras?.marketplaceProgress ?? null} initialState={order.state}>
                            <div className="min-w-0 space-y-1">
                                {/* ECOMM-247: destaca el número de orden; el código queda debajo. Sin número, el código. */}
                                {orderNumber === null
                                    ? <h1 className="break-all font-mono text-2xl font-bold sm:text-3xl"><span className="sr-only">{t('orderLabel')} </span>{order.code}</h1>
                                    : <>
                                        <h1 className="text-4xl leading-tight font-bold tabular-nums sm:text-5xl">{t('orderNumbered', {number: orderNumber})}</h1>
                                        <p className="font-mono text-sm font-semibold wrap-anywhere" data-order-code><span className="sr-only">{t('orderCodeLabel')} </span>{order.code}</p>
                                    </>}
                                {/* ECOMM-189: la fecha y la hora en una sola fila. */}
                                <p className="flex items-center gap-1.5 text-sm text-muted-foreground sm:whitespace-nowrap" data-order-date>
                                    <CalendarDays className="size-4 shrink-0" aria-hidden="true"/>
                                    {t('placedOnAt', {date: formatDate(order.createdAt, 'long', locale), time: formatTime(order.createdAt, locale)})}
                                </p>
                            </div>
                        </OrderProgressBadge>
                    </div>
                    <dl className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4" data-order-facts>
                        <HeaderFact icon={<ReceiptText className="size-4"/>} label={t('headerTotal')}>
                            <Price value={order.totalWithTax} currencyCode={order.currencyCode}/>
                        </HeaderFact>
                        <HeaderFact icon={<Package className="size-4"/>} label={t('headerPairs')}>
                            {t('headerPairsValue', {count: pairs, lines: order.lines.length})}
                        </HeaderFact>
                        <HeaderFact icon={<Store className="size-4"/>} label={t('headerWorkshops', {count: workshops.length || 1})}>
                            {workshops.length ? <span className="mt-0.5 flex flex-wrap gap-1.5" data-header-workshops>
                                {workshops.map(workshop => workshop.slug
                                    ? <Link key={workshop.code} href={`/workshops/${encodeURIComponent(workshop.slug)}`} title={t('workshopLink', {workshop: workshop.name})}
                                        className="inline-flex min-h-6 max-w-full items-center gap-1 rounded-full border bg-background px-2.5 py-0.5 text-xs font-semibold text-primary no-underline hover:bg-accent hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                                        <span className="truncate">{workshop.name}</span><ArrowUpRight className="size-3 shrink-0" aria-hidden="true"/>
                                      </Link>
                                    : <span key={workshop.code} className="inline-flex min-h-6 max-w-full items-center rounded-full border bg-background px-2.5 py-0.5 text-xs font-semibold"><span className="truncate">{workshop.name}</span></span>)}
                            </span> : '—'}
                        </HeaderFact>
                        <HeaderFact icon={community ? <Users className="size-4"/> : <Truck className="size-4"/>} label={t('headerShipping')}>
                            <span className="flex flex-wrap items-baseline gap-x-1.5" data-header-shipping>
                                {shipping.discount > 0 && <s className="text-sm font-normal text-muted-foreground"><span className="sr-only">{t('headerShippingBefore')} </span><Price value={shipping.list} currencyCode={order.currencyCode}/></s>}
                                {shipping.final > 0 ? <Price value={shipping.final} currencyCode={order.currencyCode}/> : shipping.list > 0 ? t('headerShippingPromo') : t('headerShippingFree')}
                            </span>
                            <span className="block text-xs font-normal text-muted-foreground">{community ? t('headerCommunity') : carriers.length ? carriers.join(' · ') : '—'}</span>
                        </HeaderFact>
                    </dl>
                </Card>
            </header>

            {awaitingPayment && <>
                {/* ECOMM-247: el plazo de cada taller está en su fila de la cabecera. */}
                <ReservationFloatingTimer orderCode={order.code} />
                {/* ECOMM-131: pagar o reenviar un comprobante rechazado; ECOMM-140: con todo enviado, solo el estado. */}
                <section className="mb-6" aria-label={t('pendingPaymentTitle')}>
                    <OrderPaymentPanel orderCode={order.code} variant="order" paymentSent={paymentSent} />
                </section>
            </>}
            {/* ECOMM-189: con todos los pagos confirmados, el bloque lo dice en lugar de «Tu pago está en revisión». */}
            {!awaitingPayment && <PaymentsConfirmed orderCode={order.code} progress={extras?.marketplaceProgress ?? null}/>}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="min-w-0 lg:col-span-2 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><Package className="size-5 text-muted-foreground" aria-hidden="true"/>{t('orderItems')}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {/* ECOMM-159: los productos de cada taller juntos, bajo un encabezado con el nombre del taller. */}
                            <div className="space-y-6" data-order-lines>
                                {lineGroups.map(group => (
                                    <section key={group.workshop?.code ?? 'sin-taller'} aria-label={group.workshop ? t('itemsFromWorkshop', {workshop: group.workshop.name}) : t('orderItems')} data-order-workshop={group.workshop?.code ?? ''}>
                                        {/* ECOMM-191: el WhatsApp del taller es una viñeta compacta en la fila de su nombre. */}
                                        {group.workshop && (() => {
                                            const href = whatsappPayHref(workshopWhatsapp.get(group.workshop.code), t('workshopWhatsappMessage', {workshop: group.workshop.name, code: order.code}));
                                            return (
                                                <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-2" data-order-workshop-row>
                                                    <h3 className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold" data-order-workshop-header>
                                                        <Store className="size-4 shrink-0 text-primary" aria-hidden="true"/>
                                                        <span className="min-w-0 truncate">{group.workshop.name}</span>
                                                        <span className="h-px min-w-4 flex-1 bg-border" aria-hidden="true"/>
                                                        <span className="shrink-0 text-xs font-normal text-muted-foreground">{t('workshopPairs', {count: group.lines.reduce((sum, line) => sum + line.quantity, 0)})}</span>
                                                    </h3>
                                                    {href && <span data-order-workshop-whatsapp><WhatsappPill href={href} label={t('workshopWhatsapp', {workshop: group.workshop.name})} text={t('workshopWhatsappPill')}/></span>}
                                                </div>
                                            );
                                        })()}
                                        <ul className="divide-y">
                                            {group.lines.map((line: OrderLineItem) => {
                                                return (
                                                    <li key={line.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[5rem_minmax(0,1fr)_auto]">
                                                        <div className="relative row-span-2 size-[4.5rem] overflow-hidden rounded-md border bg-white sm:row-span-1 sm:size-20">
                                                            {line.productVariant.product.featuredAsset && (
                                                                <ProductImage
                                                                    src={line.productVariant.product.featuredAsset.preview}
                                                                    alt={line.productVariant.name}
                                                                    fill
                                                                    sizes="80px"
                                                                    className="object-contain p-1"
                                                                />
                                                            )}
                                                        </div>
                                                        <div className="min-w-0 space-y-0.5">
                                                            <Link
                                                                href={`/product/${line.productVariant.product.slug}`}
                                                                className="block break-words font-medium pointer-coarse:py-1.5 hover:underline"
                                                            >
                                                                {line.productVariant.product.name}
                                                            </Link>
                                                            <p className="break-words text-sm text-muted-foreground">{line.productVariant.name}</p>
                                                            <p className="break-all text-xs text-muted-foreground">{t('skuLabel', {sku: line.productVariant.sku})}</p>
                                                        </div>
                                                        <div className="text-left sm:text-right">
                                                            <p className="font-semibold">
                                                                <Price value={line.linePriceWithTax} currencyCode={order.currencyCode}/>
                                                            </p>
                                                            <p className="whitespace-nowrap text-sm text-muted-foreground">
                                                                {t('qty', {quantity: line.quantity})} × <Price value={line.unitPriceWithTax} currencyCode={order.currencyCode}/>
                                                            </p>
                                                        </div>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </section>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    {/* ECOMM-213: el resumen del pedido como recibo, con el código al pie. */}
                    <section aria-labelledby="order-receipt-title">
                        <Receipt className="space-y-3">
                            <h2 id="order-receipt-title" className="flex items-center gap-2 font-semibold"><ReceiptText className="size-5 text-muted-foreground" aria-hidden="true"/>{t('orderSummary')}</h2>
                            <ReceiptRule double/>
                            <ReceiptRow label={t('subtotal')} value={<span><Price value={order.subTotalWithTax} currencyCode={order.currencyCode}/></span>}/>
                            {/* ECOMM-166: el costo del envío; si una promoción lo descuenta, el descuento va abajo con los demás. */}
                            <ReceiptRow label={t('shipping')} value={<span><Price value={shipping.list} currencyCode={order.currencyCode}/></span>}/>
                            {order.discounts?.length > 0 && order.discounts.map((discount: OrderDiscount, idx: number) => (
                                <ReceiptRow key={idx} label={discount.description} value={<span className="text-success">
                                    -<Price value={Math.abs(discount.amountWithTax)} currencyCode={order.currencyCode}/>
                                </span>}/>
                            ))}
                            <ReceiptRule double/>
                            <ReceiptRow strong className="text-lg" label={t('total')} value={<Price value={order.totalWithTax} currencyCode={order.currencyCode}/>}/>
                            <ReceiptRule/>
                            <ReceiptBarcode code={order.code} className="pt-1"/>
                        </Receipt>
                    </section>
                </div>

                <div className="min-w-0 space-y-6">
                    {order.shippingAddress && (
                        <InfoCard icon={<MapPin className="size-4"/>} title={t('shippingAddress')} testId="shipping-address">
                            <AddressBlock address={order.shippingAddress}/>
                        </InfoCard>
                    )}

                    {order.billingAddress && hasBilling && (
                        <InfoCard icon={<ReceiptText className="size-4"/>} title={t('billingAddress')} testId="billing-address">
                            {sameAddress ? <p className="text-muted-foreground">{t('sameAsShipping')}</p> : <AddressBlock address={order.billingAddress}/>}
                        </InfoCard>
                    )}

                    {(shippingDetails.length > 0 || order.shippingLines?.length > 0) && (
                        <InfoCard icon={<Truck className="size-4"/>} title={t('shippingMethod')} testId="shipping-method">
                            {shippingDetails.length > 0 ? (
                                <ul className="space-y-3">
                                    {parts.community && (
                                        <li className="space-y-2 rounded-lg border p-3" data-shipping-community>
                                            <div className="flex items-center gap-3">
                                                {parts.community.logo
                                                    ? <img src={`${parts.community.logo.preview}?preset=tiny`} alt="" className="size-9 shrink-0 rounded border bg-white object-contain p-0.5" loading="lazy"/>
                                                    : <span className="grid size-9 shrink-0 place-items-center rounded border bg-muted" aria-hidden="true"><Users className="size-4 text-muted-foreground"/></span>}
                                                <span className="min-w-0 flex-1">
                                                    <span className="block font-medium">{t('headerCommunity')}</span>
                                                    <span className="block text-xs text-muted-foreground">{parts.community.carrier} · {parts.community.workshops.join(', ')}</span>
                                                </span>
                                                <span className="shrink-0 font-medium"><Price value={parts.community.price} currencyCode={order.currencyCode}/></span>
                                            </div>
                                            <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><Users className="mt-0.5 size-3.5 shrink-0" aria-hidden="true"/>{t('communityShipping', {consolidator: parts.community.consolidator ?? t('workshopOnDuty')})}</p>
                                            {turnHref && <WhatsappPayLink href={turnHref} label={t('communityTurnWhatsapp', {workshop: parts.community.consolidator ?? ''})} className="w-full"/>}
                                        </li>
                                    )}
                                    {parts.separate.map(detail => (
                                        <li key={detail.channelId} className="flex items-center gap-3" data-shipping-separate={detail.channelId}>
                                            {detail.logo
                                                ? <img src={`${detail.logo.preview}?preset=tiny`} alt="" className="size-9 shrink-0 rounded border bg-white object-contain p-0.5" loading="lazy"/>
                                                : <span className="grid size-9 shrink-0 place-items-center rounded border bg-muted" aria-hidden="true"><Truck className="size-4 text-muted-foreground"/></span>}
                                            <span className="min-w-0 flex-1">
                                                <span className="block font-medium">{detail.carrier}</span>
                                                <span className="block truncate text-xs text-muted-foreground">{t('shippingFromWorkshop', {workshop: detail.workshop})}</span>
                                            </span>
                                            <span className="shrink-0 font-medium"><Price value={detail.price} currencyCode={order.currencyCode}/></span>
                                        </li>
                                    ))}
                                </ul>
                            ) : order.shippingLines.map((line: OrderShippingLine, idx: number) => (
                                <div key={idx} className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-medium">{line.shippingMethod.name}</p>
                                        {line.shippingMethod.description && <p className="text-muted-foreground">{line.shippingMethod.description}</p>}
                                    </div>
                                    <p className="shrink-0 font-medium"><Price value={line.priceWithTax} currencyCode={order.currencyCode}/></p>
                                </div>
                            ))}
                        </InfoCard>
                    )}

                    {order.payments && order.payments.length > 0 && (
                        <InfoCard icon={<CreditCard className="size-4"/>} title={t('payment')} testId="payment">
                            <ul className="space-y-3">
                                {order.payments.map((payment: OrderPayment) => (
                                    <li key={payment.id} className="space-y-1">
                                        <div className="flex justify-between gap-3">
                                            <span className="text-muted-foreground">{t('method')}</span>
                                            <span className="text-right font-medium">{(PAYMENT_METHODS as readonly string[]).includes(payment.method) ? t(`paymentMethods.${payment.method as typeof PAYMENT_METHODS[number]}`) : payment.method}</span>
                                        </div>
                                        <div className="flex justify-between gap-3">
                                            <span className="text-muted-foreground">{t('amount')}</span>
                                            <span><Price value={payment.amount} currencyCode={order.currencyCode}/></span>
                                        </div>
                                        <div className="flex justify-between gap-3">
                                            <span className="text-muted-foreground">{t('paymentStatus')}</span>
                                            <Badge variant={payment.state === 'Settled' ? 'default' : 'secondary'} className="text-xs">{(PAYMENT_STATES as readonly string[]).includes(payment.state) ? t(`paymentStates.${payment.state as typeof PAYMENT_STATES[number]}`) : payment.state}</Badge>
                                        </div>
                                        {payment.transactionId && (
                                            <div className="flex justify-between gap-3">
                                                <span className="text-muted-foreground">{t('transactionId')}</span>
                                                <span className="break-all text-right font-mono text-xs">{payment.transactionId}</span>
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </InfoCard>
                    )}
                </div>
            </div>
        </div>
    );
}
