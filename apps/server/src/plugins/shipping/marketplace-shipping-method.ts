import { LanguageCode, ShippingCalculator, ShippingEligibilityChecker } from '@vendure/core';
import { MarketplaceShippingService } from './services/marketplace-shipping.service';

let shipping: MarketplaceShippingService | undefined;

/**
 * ECOMM-118: «Envío por taller». Solo es elegible cuando el pedido tiene elecciones de envío válidas para cada taller
 * (o la comunitaria), y su precio es la suma que calcula el servicio con las tarifas de los almacenes.
 */
export const marketplaceShippingEligibility = new ShippingEligibilityChecker({
    code: 'marketplace-shipping-eligibility',
    description: [{ languageCode: LanguageCode.es, value: 'Envío por taller: elecciones completas (ECOMM-118)' }],
    args: {},
    init: injector => { shipping = injector.get(MarketplaceShippingService); },
    check: (ctx, order) => shipping ? shipping.isComplete(ctx, order) : false,
});

export const marketplaceShippingCalculator = new ShippingCalculator({
    code: 'marketplace-shipping-calculator',
    description: [{ languageCode: LanguageCode.es, value: 'Envío por taller: tarifas de cada almacén (ECOMM-118)' }],
    args: {},
    init: injector => { shipping = injector.get(MarketplaceShippingService); },
    calculate: async (ctx, order) => {
        const breakdown = await shipping!.breakdown(ctx, order);
        return {
            price: breakdown.total,
            priceIncludesTax: true,
            taxRate: 0,
            metadata: { community: breakdown.community, consolidatorChannelId: breakdown.consolidatorChannelId, shares: Object.fromEntries(breakdown.shares) },
        };
    },
});
