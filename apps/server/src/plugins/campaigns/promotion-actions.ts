import { OrderType } from '@vendure/common/lib/generated-types';
import { LanguageCode, PromotionItemAction, PromotionShippingAction } from '@vendure/core';
import { MarketplaceShippingService } from '../shipping/services/marketplace-shipping.service';
import { CAMPAIGN_DISCOUNT_ACTION, CAMPAIGN_SHIPPING_ACTION, freeShippingDiscount, parseChannelIds } from './campaign-rules';

/**
 * ECOMM-235: descuento porcentual de una campaña, solo en las líneas de los talleres que se sumaron (`channelIds`, ids
 * de canal en JSON). La promoción está asignada al canal por defecto y al de cada taller que se sumó, así el pedido de
 * cada taller recibe el mismo descuento que el carrito y los totales coinciden al reservar.
 */
export const campaignWorkshopDiscount = new PromotionItemAction({
    code: CAMPAIGN_DISCOUNT_ACTION,
    description: [{ languageCode: LanguageCode.es, value: 'Campaña de temporada: { discount } % en los productos de los talleres que se sumaron' }],
    args: {
        discount: { type: 'float', ui: { component: 'number-form-input', suffix: '%', min: 0, max: 90 } },
        channelIds: { type: 'string', ui: { component: 'textarea-form-input' } },
    },
    execute(ctx, orderLine, args) {
        if (!orderLine.sellerChannelId || !parseChannelIds(args.channelIds).has(String(orderLine.sellerChannelId))) return 0;
        const unitPrice = ctx.channel.pricesIncludeTax ? orderLine.unitPriceWithTax : orderLine.unitPrice;
        return -unitPrice * (args.discount / 100);
    },
});

let shipping: MarketplaceShippingService | undefined;

/** Prioridad del envío gratis: se aplica después de otras promociones de envío (Vendure las ordena de menor a mayor). */
export const CAMPAIGN_SHIPPING_PRIORITY = 10;

/**
 * ECOMM-235: envío gratis de una campaña. Descuenta la parte del envío de los talleres que se sumaron; si todos se
 * sumaron, el envío completo. Solo en el carrito (canal por defecto): al reservar, `afterSellerOrdersCreated` deja en
 * cero el envío de esos talleres y reparte el resto entre los demás. Nunca descuenta más de lo que queda del envío
 * después de otras promociones (por ejemplo, un envío gratis general), así el envío no queda en negativo.
 */
export const campaignWorkshopFreeShipping = new PromotionShippingAction({
    code: CAMPAIGN_SHIPPING_ACTION,
    description: [{ languageCode: LanguageCode.es, value: 'Campaña de temporada: envío gratis en la parte de los talleres que se sumaron' }],
    args: {
        channelIds: { type: 'string', ui: { component: 'textarea-form-input' } },
    },
    priorityValue: CAMPAIGN_SHIPPING_PRIORITY,
    init(injector) { shipping = injector.get(MarketplaceShippingService); },
    async execute(ctx, shippingLine, order, args) {
        if (order.type === OrderType.Seller) return 0;
        const price = shippingLine.listPriceIncludesTax ? shippingLine.priceWithTax : shippingLine.price;
        const remaining = Math.max(0, shippingLine.listPriceIncludesTax ? shippingLine.discountedPriceWithTax : shippingLine.discountedPrice);
        if (price <= 0 || remaining <= 0) return 0;
        const joined = parseChannelIds(args.channelIds);
        if (!joined.size) return 0;
        let discount: number;
        try {
            const breakdown = await shipping!.breakdown(ctx, order);
            const separate = new Map([...breakdown.shares].filter(([channelId]) => !breakdown.communityChannels.includes(channelId)));
            const community = breakdown.communityChannels.length ? { total: breakdown.communityTotal, channelIds: breakdown.communityChannels } : null;
            discount = freeShippingDiscount({ price, joined, separate, community });
        } catch {
            // Sin elecciones de envío por taller (envío anterior): gratis solo si todos los talleres del carrito se sumaron.
            const channels = new Set(order.lines.map(line => String(line.sellerChannelId ?? '')));
            discount = channels.size && [...channels].every(id => joined.has(id)) ? price : 0;
        }
        const amount = Math.min(discount, remaining);
        return amount > 0 ? -amount : 0;
    },
});
