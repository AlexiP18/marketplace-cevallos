import { OrderType } from '@vendure/common/lib/generated-types';
import { LanguageCode, ShippingCalculator, ShippingEligibilityChecker } from '@vendure/core';
import { MarketplaceShippingService } from './services/marketplace-shipping.service';

let shipping: MarketplaceShippingService | undefined;

/**
 * ECOMM-118: «Envío por taller». Solo es elegible cuando el pedido tiene elecciones de envío válidas para cada taller
 * (o la comunitaria), y su precio es la suma que calcula el servicio con las tarifas de los almacenes.
 *
 * Los pedidos de cada taller (`OrderType.Seller`) heredan esta línea al reservar, con la parte que les asignó
 * `afterSellerOrdersCreated`; las elecciones viven solo en el pedido principal. Si Vendure recalcula un pedido de taller
 * (p. ej. al modificarlo), se conserva esa parte en vez de perder la línea de envío (revisión de la MR).
 */
export const marketplaceShippingEligibility = new ShippingEligibilityChecker({
    code: 'marketplace-shipping-eligibility',
    description: [{ languageCode: LanguageCode.es, value: 'Envío por taller: elecciones completas (ECOMM-118)' }],
    args: {},
    init: injector => { shipping = injector.get(MarketplaceShippingService); },
    check: (ctx, order) => order.type === OrderType.Seller || (shipping ? shipping.isComplete(ctx, order) : false),
});

export const marketplaceShippingCalculator = new ShippingCalculator({
    code: 'marketplace-shipping-calculator',
    description: [{ languageCode: LanguageCode.es, value: 'Envío por taller: tarifas de cada almacén (ECOMM-118)' }],
    args: {},
    init: injector => { shipping = injector.get(MarketplaceShippingService); },
    calculate: async (ctx, order) => {
        if (order.type === OrderType.Seller) {
            return { price: order.shippingLines?.[0]?.listPrice ?? order.shippingWithTax ?? 0, priceIncludesTax: true, taxRate: 0, metadata: { sellerOrder: true } };
        }
        const breakdown = await shipping!.breakdown(ctx, order);
        return {
            price: breakdown.total,
            priceIncludesTax: true,
            taxRate: 0,
            metadata: { community: breakdown.community, consolidatorChannelId: breakdown.consolidatorChannelId, shares: Object.fromEntries(breakdown.shares) },
        };
    },
});
