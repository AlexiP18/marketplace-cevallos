import { Asset, DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { CarrierKind, CarrierRate, CoverageArea } from '../shipping-rules';

/**
 * ECOMM-118: transportista con sus datos y sus tarifas por zona. Sin canal (`channelId` nulo) pertenece a la lista
 * base del marketplace, que solo edita el superadministrador (ECOMM-138).
 * Con canal, es la preferencia de un almacén sobre un transportista base (`baseCarrierId`): si lo ofrece (`active`) y,
 * solo en la entrega propia, sus tarifas. Las filas de almacén sin transportista base son anteriores a ECOMM-138 y no
 * se ofrecen.
 */
@Entity('shipping_carrier')
export class ShippingCarrier extends VendureEntity {
    constructor(input?: DeepPartial<ShippingCarrier>) { super(input); }

    @Index('IDX_shipping_carrier_channel')
    @Column({ type: 'int', nullable: true }) channelId: number | null;
    /** Transportista de la lista base del que se copió. */
    @Column({ type: 'int', nullable: true }) baseCarrierId: number | null;
    /** ECOMM-138: operadora de courier, encomienda en cooperativa de bus o entrega propia del taller. */
    @Column({ type: 'varchar', length: 20, default: 'COURIER' }) kind: CarrierKind;
    @Column({ type: 'varchar', length: 100 }) name: string;
    @Column({ type: 'varchar', length: 120, default: '' }) service: string;
    /** Teléfono fijo (ECOMM-203: con formato `0X XXX XXXX`; los anteriores pueden ser texto libre). */
    @Column({ type: 'varchar', length: 30, default: '' }) phone: string;
    /** ECOMM-203: celular y WhatsApp de la operadora, con formato `09X XXX XXXX`. */
    @Column({ type: 'varchar', length: 20, default: '' }) mobilePhone: string;
    @Column({ type: 'varchar', length: 20, default: '' }) whatsapp: string;
    @Column({ type: 'varchar', length: 120, default: '' }) email: string;
    @Column({ type: 'varchar', length: 255, default: '' }) website: string;
    /** Enlace de rastreo; `{guia}` se reemplaza por el número de guía. */
    @Column({ type: 'varchar', length: 255, default: '' }) trackingUrl: string;
    @Column({ type: 'text', default: '' }) notes: string;
    @Column({ type: 'boolean', default: true }) active: boolean;
    @Column({ type: 'int', default: 0 }) position: number;
    @Column({ type: 'jsonb', default: () => `'[]'` }) rates: CarrierRate[];
    /** ECOMM-150: en la entrega propia de un almacén, las provincias o cantones a los que entrega y su costo. */
    @Column({ type: 'jsonb', nullable: true }) coverage: CoverageArea[] | null;
    /** ECOMM-138: logo del transportista (solo en la lista base). */
    @ManyToOne(() => Asset, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'logoId' })
    logo?: Asset | null;
    @Column({ type: 'int', nullable: true }) logoId: number | null;
}
