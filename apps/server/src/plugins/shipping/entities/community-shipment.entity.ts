import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

export type CommunityParticipant = { channelId: string; workshop: string; weightKg: number; share: number; handedOver: boolean };
export type CommunityShipmentStatus = 'PENDING' | 'SHIPPED' | 'CANCELLED';

/**
 * ECOMM-118: envío comunitario de un pedido. Los talleres participantes entregan sus pares al que consolida, que
 * despacha un solo paquete con el transportista elegido por el comprador.
 */
@Entity('community_shipment')
export class CommunityShipment extends VendureEntity {
    constructor(input?: DeepPartial<CommunityShipment>) { super(input); }

    @Index('IDX_community_shipment_order', { unique: true })
    @Column({ type: 'int' }) aggregateOrderId: number;
    @Column({ type: 'varchar', length: 40 }) orderCode: string;
    @Column({ type: 'int' }) consolidatorChannelId: number;
    @Column({ type: 'varchar', length: 100 }) carrierName: string;
    @Column({ type: 'varchar', length: 30, default: '' }) carrierPhone: string;
    @Column({ type: 'varchar', length: 255, default: '' }) trackingUrl: string;
    @Column({ type: 'varchar', length: 200, default: '' }) destination: string;
    @Column({ type: 'double precision' }) totalWeightKg: number;
    @Column({ type: 'int' }) cost: number;
    @Column({ type: 'varchar', length: 20, default: 'PENDING' }) status: CommunityShipmentStatus;
    @Column({ type: 'varchar', length: 80, default: '' }) trackingCode: string;
    @Column({ type: 'jsonb', default: () => `'[]'` }) participants: CommunityParticipant[];
}

/** Mensaje del hilo de coordinación de un envío comunitario. */
@Entity('community_shipment_message')
export class CommunityShipmentMessage extends VendureEntity {
    constructor(input?: DeepPartial<CommunityShipmentMessage>) { super(input); }

    @Index('IDX_community_shipment_message_shipment')
    @Column({ type: 'int' }) shipmentId: number;
    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'varchar', length: 160 }) author: string;
    @Column({ type: 'text' }) body: string;
}

/** Aviso para un almacén: envíos comunitarios (ECOMM-118) y pedidos (ECOMM-144: compra, comprobante y pago). */
@Entity('shipping_notification')
export class ShippingNotification extends VendureEntity {
    constructor(input?: DeepPartial<ShippingNotification>) { super(input); }

    @Index('IDX_shipping_notification_channel')
    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'varchar', length: 40 }) kind: string;
    @Column({ type: 'varchar', length: 200 }) title: string;
    @Column({ type: 'text', default: '' }) body: string;
    @Column({ type: 'int', nullable: true }) communityShipmentId: number | null;
    /** ECOMM-144: pedido del taller al que se refiere el aviso. */
    @Column({ type: 'int', nullable: true }) orderId: number | null;
    @Column({ type: 'timestamp', nullable: true }) readAt: Date | null;
}
