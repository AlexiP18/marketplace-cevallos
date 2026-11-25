import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

/** ECOMM-118: origen de los envíos y peso por par predeterminado de un almacén. */
@Entity('warehouse_shipping_settings')
export class WarehouseShippingSettings extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseShippingSettings>) { super(input); }

    @Index('IDX_warehouse_shipping_settings_channel', { unique: true })
    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'varchar', length: 60, default: 'Tungurahua' }) originProvince: string;
    @Column({ type: 'varchar', length: 60, default: 'Cevallos' }) originCanton: string;
    /** Peso de un par con su caja (kg), para los productos sin peso propio. */
    @Column({ type: 'double precision', default: 1 }) defaultPairWeightKg: number;
}
