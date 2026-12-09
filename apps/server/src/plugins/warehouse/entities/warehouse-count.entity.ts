import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

export type CountState = 'ABIERTO' | 'APLICADO' | 'ANULADO';

/**
 * ECOMM-201: conteo cíclico de una percha. Mientras está ABIERTO se escanean los pares que hay físicamente; al aplicarlo,
 * el Administrador registra las diferencias (pares perdidos, pares de otra ubicación) y `result` guarda lo aplicado.
 */
@Entity('warehouse_count')
@Index('warehouse_count_open_shelf_unique', ['shelfId'], { unique: true, where: `"state" = 'ABIERTO'` })
@Index('warehouse_count_channel_idx', ['channelId', 'id'])
export class WarehouseCount extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseCount>) { super(input); }

    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) shelfId: number;
    @Column({ type: 'int' }) stockLocationId: number;
    @Column({ type: 'varchar', length: 12, default: 'ABIERTO' }) state: CountState;
    @Column({ type: 'int' }) openedByUserId: number;
    @Column({ type: 'int', nullable: true }) closedByUserId: number | null;
    @Column({ type: 'timestamp', nullable: true }) closedAt: Date | null;
    @Column({ type: 'jsonb', nullable: true }) result: CountResult | null;
}

/** Lo que dejó aplicado un conteo: códigos por resultado. */
export type CountResult = { lost: string[]; moved: string[]; found: string[]; skipped: Array<{ code: string; reason: string }> };
