import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index, Unique } from 'typeorm';

/** Estados de un par serializado (ECOMM-200, Fase 1). Los demás (cuarentena, dañado, impar, anulado, perdido) llegan en la Fase 2. */
export const PAIR_STATES = ['EN_RECEPCION', 'EN_PERCHA', 'ALISTADO', 'DESPACHADO'] as const;
export type PairState = typeof PAIR_STATES[number];

/**
 * ECOMM-200: un par físico con su QR único. El QR no guarda percha ni estado: esos datos viven aquí y se consultan al
 * escanear. Los pares cuentan en el stock de Vendure mientras no estén DESPACHADO.
 */
@Entity('warehouse_pair')
@Unique('warehouse_pair_label_unique', ['labelCodeId'])
@Index('warehouse_pair_variant_state_idx', ['channelId', 'productVariantId', 'state'])
@Index('warehouse_pair_location_state_idx', ['stockLocationId', 'state'])
export class WarehousePair extends VendureEntity {
    constructor(input?: DeepPartial<WarehousePair>) { super(input); }

    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) productVariantId: number;
    @Column({ type: 'int' }) labelCodeId: number;
    @Column({ type: 'int' }) receiptId: number;
    @Column({ type: 'varchar', length: 24 }) state: PairState;
    /** Ubicación de Vendure donde está el par: la de recepción o una percha. Vacía solo al despachar. */
    @Column({ type: 'int', nullable: true }) stockLocationId: number | null;
    @Column({ type: 'int', nullable: true }) orderLineId: number | null;
}
