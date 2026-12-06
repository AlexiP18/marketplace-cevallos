import { OnApplicationBootstrap } from '@nestjs/common';
import { OrderType } from '@vendure/common/lib/generated-types';
import { EventBus, LanguageCode, Logger, OrderStateTransitionEvent, PluginCommonModule, VendurePlugin } from '@vendure/core';
import { MarketplaceOrderReservedEvent } from '../marketplace/events/order-reserved.event';
import { PaymentProofSubmittedEvent } from '../warehouse/events/payment-proof-submitted.event';
import { PaymentProofRetryEvent } from '../warehouse/events/payment-proof-retry.event';
import { WarehouseNoticeService } from './services/warehouse-notice.service';
import { shippingAdminApi, shippingShopApi } from './api/shipping.graphql';
import { AdminCommunityShipmentResolver, AdminShippingResolver, ShopCommunityTurnResolver, ShopOrderShippingResolver, ShopShippingOptionResolver, ShopShippingResolver } from './api/shipping.resolver';
import { CommunityShipment, CommunityShipmentMessage, ShippingNotification } from './entities/community-shipment.entity';
import { CommunityShipmentService } from './services/community-shipment.service';
import { CommunityShippingTurn } from './entities/community-shipping-turn.entity';
import { ShippingCarrier } from './entities/shipping-carrier.entity';
import { WarehouseShippingSettings } from './entities/warehouse-shipping-settings.entity';
import { marketplaceShippingCalculator, marketplaceShippingEligibility } from './marketplace-shipping-method';
import { MarketplaceShippingService } from './services/marketplace-shipping.service';

/**
 * ECOMM-118: envíos por almacén. Transportistas con tarifas por zona y peso, envío comunitario entre talleres adscritos y
 * el método «Envío por taller» del checkout. ECOMM-138: la lista de transportistas (operadoras, cooperativas de bus y
 * entrega propia, con logo) la edita el superadministrador; cada almacén elige cuáles ofrece y el costo de su entrega
 * propia, y el envío comunitario lo consolida un almacén de turno.
 */
@VendurePlugin({
    imports: [PluginCommonModule],
    entities: [ShippingCarrier, WarehouseShippingSettings, CommunityShipment, CommunityShipmentMessage, ShippingNotification, CommunityShippingTurn],
    providers: [MarketplaceShippingService, CommunityShipmentService, WarehouseNoticeService],
    // ECOMM-190: Bodega registra la entrega al turno y el despacho del envío comunitario.
    exports: [MarketplaceShippingService, CommunityShipmentService],
    configuration: config => {
        config.shippingOptions.shippingCalculators.push(marketplaceShippingCalculator);
        config.shippingOptions.shippingEligibilityCheckers.push(marketplaceShippingEligibility);
        config.customFields.Product = [...(config.customFields.Product || []), {
            // ECOMM-138: se guarda en kg (lo usan las tarifas). ECOMM-187: lo pinta el bloque «Peso por par con caja» de la
            // ficha, en kg o lb, y es obligatorio al guardar la ficha (footwear-catalog/product-rules.ts). Los productos
            // anteriores sin peso usan el peso por par del almacén.
            name: 'pesoParKg', type: 'float', nullable: true, min: 0, max: 20,
            label: [{ languageCode: LanguageCode.es, value: 'Peso por par con caja (kg)' }, { languageCode: LanguageCode.en, value: 'Weight per pair with box (kg)' }],
            ui: { component: 'pair-weight-hidden-field' },
        }];
        // Elecciones de envío del carrito; solo las escribe el servidor, validadas (ECOMM-118).
        config.customFields.Order = [...(config.customFields.Order || []), { name: 'marketplaceShipping', type: 'text', nullable: true, internal: true }];
        return config;
    },
    adminApiExtensions: { schema: shippingAdminApi, resolvers: [AdminShippingResolver, AdminCommunityShipmentResolver] },
    shopApiExtensions: { schema: shippingShopApi, resolvers: [ShopShippingResolver, ShopOrderShippingResolver, ShopCommunityTurnResolver, ShopShippingOptionResolver] },
    dashboard: './dashboard/index.tsx',
    compatibility: '^3.0.0',
})
export class ShippingPlugin implements OnApplicationBootstrap {
    constructor(private events: EventBus, private community: CommunityShipmentService, private notices: WarehouseNoticeService) {}

    onApplicationBootstrap() {
        // ECOMM-144: avisos de pedidos para el almacén (compra nueva, comprobante por revisar y pago confirmado).
        const warn = (what: string) => (error: unknown) => Logger.error(`No se pudo crear el aviso de ${what}: ${error instanceof Error ? error.message : String(error)}`, 'ShippingPlugin');
        this.events.ofType(MarketplaceOrderReservedEvent).subscribe(event => void this.notices.newOrder(event.ctx, event.aggregateOrderId, event.expiresAt).catch(warn('compra nueva')));
        this.events.ofType(PaymentProofSubmittedEvent).subscribe(event => void this.notices.paymentProof(event.ctx, event.proof.orderId, event.proof.channelId, event.proof.amount, event.proof.currencyCode, event.proof.expiresAt).catch(warn('comprobante')));
        this.events.ofType(PaymentProofRetryEvent).subscribe(event => void this.notices.proofHandled(event.ctx, event.retry.orderId, event.retry.channelId).catch(warn('comprobante atendido')));
        this.events.ofType(OrderStateTransitionEvent).subscribe(event => {
            if (event.toState === 'PaymentSettled' && event.order.type === OrderType.Seller) void this.notices.paymentConfirmed(event.ctx, event.order.id).catch(warn('pago confirmado'));
        });
        // Si el pedido se cancela (por ejemplo, venció la reserva), su envío comunitario tampoco se hace.
        this.events.ofType(OrderStateTransitionEvent).subscribe(event => {
            if (event.toState === 'Cancelled' && event.order.type === OrderType.Aggregate) void this.community.cancelForOrder(event.ctx, event.order.id).catch(error =>
                Logger.error(`No se pudo cancelar el envío comunitario del pedido ${event.order.code}: ${error instanceof Error ? error.message : String(error)}`, 'ShippingPlugin'));
        });
    }
}
