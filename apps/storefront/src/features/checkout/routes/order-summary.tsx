'use client';

import { useState } from 'react';
import {ProductImage} from '@/components/product-image';
import { ChevronDown, ShoppingBag, Store, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Separator } from '@/components/ui/separator';
import { OrderLine } from './types';
import { useCheckout } from './checkout-provider';
import { Price } from '@/features/pricing/price';
import {useTranslations} from 'next-intl';
import {useQuery} from '@tanstack/react-query';
import {Link} from '@/platform/i18n/navigation';
import {catalogCart} from '@/features/catalog/actions';
import {linesByWorkshop} from '../payment-choice.mjs';
import {getShippingQuote} from './shipping-actions';
import {InfoHint} from '@/components/ui/info-hint';
import {shippingBreakdown, shippingDiscount} from '../shipping-breakdown.mjs';
import {cartLineAttributes} from '@/features/catalog/cart-line-model.mjs';

/** ECOMM-191: etiquetas de las características del par, en el orden de `cartLineAttributes`. */
const ATTRIBUTE_LABELS = {color: 'summaryColor', talla: 'summarySize', capellada: 'summaryUpper', suela: 'summarySole'} as const;

function OrderSummaryContent({ order, t }: { order: ReturnType<typeof useCheckout>['order']; t: ReturnType<typeof useTranslations<'Checkout'>> }) {
  // El taller de cada línea sale del carrito (la misma consulta que el encabezado y el paso de pago).
  const cart = useQuery({ queryKey: ['catalog-cart'], queryFn: catalogCart });
  const workshopOf = new Map((cart.data?.lines ?? []).map(line => [line.id, line.marketplaceWorkshop]));
  const groups = linesByWorkshop(order.lines as OrderLine[], line => workshopOf.get(line.id));
  // ECOMM-160: los talleres que van en el envío comunitario llevan su badge (la misma cotización que el paso 2).
  const quote = useQuery({ queryKey: ['marketplace-shipping'], queryFn: getShippingQuote });
  const community = new Set(quote.data?.community ? quote.data.groups.filter(group => group.inCommunity).map(group => group.channelId) : []);
  // ECOMM-177: el envío se desglosa en comunitario y aparte, y la promoción de envío gratis dice cuánto cubre.
  const shippingTotal = (order.shippingLines ?? []).reduce((sum, line) => sum + line.priceWithTax, 0);
  const shippingParts = order.shippingLines?.length ? shippingBreakdown(quote.data, shippingTotal) : null;
  const freeShipping = shippingDiscount(order.shippingLines ?? []);
  const freeShippingIndex = freeShipping > 0 ? (order.discounts ?? []).findIndex(discount => -discount.amountWithTax === freeShipping) : -1;
  return (
    <div className="space-y-4">
      {/* ECOMM-156: los pares de cada taller juntos, con una línea separadora y el nombre del taller (enlace a su página). */}
      <div className="space-y-4">
        {groups.map((group, index) => (
          <section key={group.workshop?.code ?? `sin-taller-${index}`} className="space-y-3" aria-label={group.workshop?.name ?? t('orderSummary')} data-summary-workshop={group.workshop?.code ?? ''}>
            {group.workshop && (
              <div className="flex items-center gap-2">
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
                {group.workshop.slug
                  ? <Link href={`/workshops/${encodeURIComponent(group.workshop.slug)}`} className="inline-flex max-w-[70%] items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-semibold text-primary no-underline hover:bg-accent hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" title={t('summaryWorkshopLink', {workshop: group.workshop.name})}>
                      <Store className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{group.workshop.name}</span>
                    </Link>
                  : <span className="inline-flex max-w-[70%] items-center gap-1.5 px-3 py-1 text-xs font-semibold"><Store className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{group.workshop.name}</span></span>}
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
              </div>
            )}
            {group.workshop?.channelId && community.has(group.workshop.channelId) && (
              <div className="-mt-1 flex items-center justify-center gap-1" data-summary-community>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  <Users className="size-3.5" aria-hidden="true" />{t('summaryCommunityBadge')}
                </span>
                <InfoHint label={t('summaryCommunityInfoLabel')} content={t('summaryCommunityInfo')} />
              </div>
            )}
            {/* ECOMM-191: cada par con sus características por etiqueta (como el carrito lateral), no el nombre largo de la variante. */}
            <ul className="divide-y rounded-xl border" data-summary-lines>
            {group.lines.map((line: OrderLine) => {
              const attributes = cartLineAttributes(line.productVariant.options);
              return (
                <li key={line.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 p-3" data-summary-line>
                  {line.productVariant.product.featuredAsset ? (
                    <div className="row-span-2 size-14 overflow-hidden rounded-lg border bg-white">
                      <ProductImage
                        src={line.productVariant.product.featuredAsset.preview}
                        alt={line.productVariant.name}
                        width={56}
                        height={56}
                        className="object-contain w-full h-full"
                      />
                    </div>
                  ) : (
                    <div className="row-span-2 flex size-14 items-center justify-center rounded-lg bg-muted">
                      <ShoppingBag className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                    </div>
                  )}
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <p className="min-w-0 break-words text-sm font-semibold leading-snug line-clamp-2">
                      {line.productVariant.product.name}
                    </p>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">
                      <Price value={line.linePriceWithTax} currencyCode={order.currencyCode} />
                    </span>
                  </div>
                  <div className="min-w-0 space-y-2">
                    {attributes.length > 0 ? (
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs" data-summary-attributes>
                        {attributes.map(attribute => (
                          <div key={attribute.key} className="min-w-0">
                            <dt className="text-muted-foreground">{t(ATTRIBUTE_LABELS[attribute.key])}</dt>
                            <dd className="break-words font-medium">{attribute.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : line.productVariant.name !== line.productVariant.product.name && (
                      <p className="break-words text-xs text-muted-foreground">{line.productVariant.name}</p>
                    )}
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {t('qty', {quantity: line.quantity})} × <Price value={line.unitPriceWithTax} currencyCode={order.currencyCode} />
                    </p>
                  </div>
                </li>
              );
            })}
            </ul>
          </section>
        ))}
      </div>

      <Separator />

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{t('subtotal')}</span>
          <span>
            <Price value={order.subTotalWithTax} currencyCode={order.currencyCode} />
          </span>
        </div>

        {order.discounts && order.discounts.length > 0 && (
          <>
            {order.discounts.map((discount, index: number) => (
              <div key={index} className="text-sm text-green-700 dark:text-green-400" data-summary-discount>
                <div className="flex justify-between gap-3">
                  <span>{discount.description}</span>
                  <span className="shrink-0">
                    <Price value={discount.amountWithTax} currencyCode={order.currencyCode} />
                  </span>
                </div>
                {index === freeShippingIndex && (
                  <p className="text-xs text-muted-foreground" data-free-shipping-covers>
                    {t(shippingParts?.some(part => part.kind === 'community') && shippingParts.some(part => part.kind === 'separate')
                      ? 'freeShippingCoversBoth'
                      : shippingParts?.some(part => part.kind === 'community') ? 'freeShippingCoversCommunity' : 'freeShippingCovers')}
                  </p>
                )}
              </div>
            ))}
          </>
        )}

        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{t('shipping')}</span>
          <span>
            {/* ECOMM-166: con el envío elegido, su costo; una promoción de envío gratis va abajo, con los descuentos. */}
            {order.shippingLines?.length
              ? <Price value={shippingTotal} currencyCode={order.currencyCode} />
              : t('toBeCalculated')}
          </span>
        </div>
        {shippingParts && (
          <ul className="space-y-1 border-l-2 pl-3 text-xs text-muted-foreground" aria-label={t('shippingBreakdown')} data-shipping-breakdown>
            {shippingParts.map(part => (
              <li key={part.key} className="flex justify-between gap-3" data-shipping-part={part.kind}>
                <span className="min-w-0">{part.kind === 'community' ? t('shippingPartCommunity', {workshops: part.workshops.join(', ')}) : t('shippingPartSeparate', {workshop: part.workshops[0]})}</span>
                <span className="shrink-0 tabular-nums"><Price value={part.price} currencyCode={order.currencyCode} /></span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Separator />

      <div className="flex justify-between font-bold text-lg">
        <span>{t('total')}</span>
        <span>
          <Price value={order.totalWithTax} currencyCode={order.currencyCode} />
        </span>
      </div>
    </div>
  );
}

export default function OrderSummary() {
  const t = useTranslations('Checkout');
  const { order } = useCheckout();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Mobile: Collapsible summary */}
      <div className="lg:hidden">
        <Card className="rounded-2xl shadow-sm">
          <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            <CollapsibleTrigger className="w-full">
              <CardHeader className="cursor-pointer">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingBag className="h-5 w-5" />
                    {t('orderSummary')} ({order.lines.length} {order.lines.length === 1 ? t('item') : t('items')})
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg">
                      <Price value={order.totalWithTax} currencyCode={order.currencyCode} />
                    </span>
                    <ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <OrderSummaryContent order={order} t={t} />
              </CardContent>
            </CollapsibleContent>
          </Collapsible>
        </Card>
      </div>

      {/* Desktop: Always visible sticky summary */}
      <div className="hidden lg:block">
        <Card className="sticky top-48 rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>{t('orderSummary')}</CardTitle>
          </CardHeader>
          <CardContent>
            <OrderSummaryContent order={order} t={t} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
