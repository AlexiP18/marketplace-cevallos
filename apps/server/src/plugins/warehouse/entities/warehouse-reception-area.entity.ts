import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Unique } from 'typeorm';

/**
 * ECOMM-200: ubicación de Vendure donde esperan los pares recién recibidos hasta que se escanean en una percha.
 * No es una percha, así que la estrategia de stock no la cuenta como vendible. Hay una por almacén.
 */
@Entity('warehouse_reception_area')
@Unique('warehouse_reception_area_channel_unique', ['channelId'])
@Unique('warehouse_reception_area_location_unique', ['stockLocationId'])
export class WarehouseReceptionArea extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseReceptionArea>) { super(input); }
    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) stockLocationId: number;
}
