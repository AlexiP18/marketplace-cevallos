import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';
import type { CarrierRate } from '../shipping-rules';

/**
 * ECOMM-118: transportista con sus datos y sus tarifas por zona. Sin canal (`channelId` nulo) pertenece a la lista
 * base del marketplace; con canal, es del almacén de ese canal.
 */
@Entity('shipping_carrier')
export class ShippingCarrier extends VendureEntity {
    constructor(input?: DeepPartial<ShippingCarrier>) { super(input); }

    @Index('IDX_shipping_carrier_channel')
    @Column({ type: 'int', nullable: true }) channelId: number | null;
    /** Transportista de la lista base del que se copió. */
    @Column({ type: 'int', nullable: true }) baseCarrierId: number | null;
    @Column({ type: 'varchar', length: 100 }) name: string;
    @Column({ type: 'varchar', length: 120, default: '' }) service: string;
    @Column({ type: 'varchar', length: 30, default: '' }) phone: string;
    @Column({ type: 'varchar', length: 120, default: '' }) email: string;
    @Column({ type: 'varchar', length: 255, default: '' }) website: string;
    /** Enlace de rastreo; `{guia}` se reemplaza por el número de guía. */
    @Column({ type: 'varchar', length: 255, default: '' }) trackingUrl: string;
    @Column({ type: 'text', default: '' }) notes: string;
    @Column({ type: 'boolean', default: true }) active: boolean;
    @Column({ type: 'int', default: 0 }) position: number;
    @Column({ type: 'jsonb', default: () => `'[]'` }) rates: CarrierRate[];
}
