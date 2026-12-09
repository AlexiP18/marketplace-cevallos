import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Unique } from 'typeorm';

export const HOLDING_AREA_KINDS = ['RECEPCION', 'CUARENTENA'] as const;
export type HoldingAreaKind = typeof HOLDING_AREA_KINDS[number];

/**
 * ECOMM-200: ubicación de Vendure donde esperan los pares recién recibidos hasta que se escanean en una percha.
 * ECOMM-201: el mismo registro guarda la ubicación de cuarentena (pares en cuarentena, dañados o impares). Ninguna es
 * percha, así que la estrategia de stock no las cuenta como vendibles. Hay una de cada tipo por almacén.
 */
@Entity('warehouse_reception_area')
@Unique('warehouse_reception_area_channel_kind_unique', ['channelId', 'kind'])
@Unique('warehouse_reception_area_location_unique', ['stockLocationId'])
export class WarehouseReceptionArea extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseReceptionArea>) { super(input); }
    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) stockLocationId: number;
    @Column({ type: 'varchar', length: 16, default: 'RECEPCION' }) kind: HoldingAreaKind;
}
