import { OnApplicationBootstrap } from '@nestjs/common';
import { OrderType } from '@vendure/common/lib/generated-types';
import { EventBus, LanguageCode, Logger, OrderStateTransitionEvent, PluginCommonModule, VendurePlugin } from '@vendure/core';
import { shippingAdminApi, shippingShopApi } from './api/shipping.graphql';
import { AdminCommunityShipmentResolver, AdminShippingResolver, ShopShippingResolver } from './api/shipping.resolver';
import { CommunityShipment, CommunityShipmentMessage, ShippingNotification } from './entities/community-shipment.entity';
import { CommunityShipmentService } from './services/community-shipment.service';
import { ShippingCarrier } from './entities/shipping-carrier.entity';
import { WarehouseShippingSettings } from './entities/warehouse-shipping-settings.entity';
import { marketplaceShippingCalculator, marketplaceShippingEligibility } from './marketplace-shipping-method';
import { MarketplaceShippingService } from './services/marketplace-shipping.service';

/**
 * ECOMM-118: envíos por almacén. Transportistas con tarifas por zona y peso (lista base de Ecuador y de cada almacén),
 * envío comunitario entre talleres adscritos y el método «Envío por taller» del checkout.
 */
@VendurePlugin({
    imports: [PluginCommonModule],
    entities: [ShippingCarrier, WarehouseShippingSettings, CommunityShipment, CommunityShipmentMessage, ShippingNotification],
    providers: [MarketplaceShippingService, CommunityShipmentService],
    exports: [MarketplaceShippingService],
    configuration: config => {
        config.shippingOptions.shippingCalculators.push(marketplaceShippingCalculator);
        config.shippingOptions.shippingEligibilityCheckers.push(marketplaceShippingEligibility);
        config.customFields.Product = [...(config.customFields.Product || []), {
            name: 'pesoParKg', type: 'float', nullable: true, min: 0, max: 20,
            label: [{ languageCode: LanguageCode.es, value: 'Peso por par con caja (kg)' }, { languageCode: LanguageCode.en, value: 'Weight per pair with box (kg)' }],
            description: [{ languageCode: LanguageCode.es, value: 'Para calcular el envío. Vacío: se usa el peso por par de tu almacén (Multivendedor → Envíos).' }],
        }];
        // Elecciones de envío del carrito; solo las escribe el servidor, validadas (ECOMM-118).
        config.customFields.Order = [...(config.customFields.Order || []), { name: 'marketplaceShipping', type: 'text', nullable: true, internal: true }];
        return config;
    },
    adminApiExtensions: { schema: shippingAdminApi, resolvers: [AdminShippingResolver, AdminCommunityShipmentResolver] },
    shopApiExtensions: { schema: shippingShopApi, resolvers: [ShopShippingResolver] },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class ShippingPlugin implements OnApplicationBootstrap {
    constructor(private events: EventBus, private community: CommunityShipmentService) {}

    onApplicationBootstrap() {
        // Si el pedido se cancela (por ejemplo, venció la reserva), su envío comunitario tampoco se hace.
        this.events.ofType(OrderStateTransitionEvent).subscribe(event => {
            if (event.toState === 'Cancelled' && event.order.type === OrderType.Aggregate) void this.community.cancelForOrder(event.ctx, event.order.id).catch(error =>
                Logger.error(`No se pudo cancelar el envío comunitario del pedido ${event.order.code}: ${error instanceof Error ? error.message : String(error)}`, 'ShippingPlugin'));
        });
    }
}
