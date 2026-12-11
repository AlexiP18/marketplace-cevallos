import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index, Unique } from 'typeorm';

/** Estados de un par serializado: los de la Fase 1 (ECOMM-200) y los de control de la Fase 2 (ECOMM-201). `DANADO` va sin eñe. */
export const PAIR_STATES = ['EN_RECEPCION', 'EN_PERCHA', 'ALISTADO', 'DESPACHADO', 'CUARENTENA', 'DANADO', 'IMPAR', 'PERDIDO', 'ANULADO'] as const;
export type PairState = typeof PAIR_STATES[number];

/**
 * ECOMM-200: un par físico con su QR único. El QR no guarda percha ni estado: esos datos viven aquí y se consultan al
 * escanear. Los pares cuentan en el stock de Vendure mientras estén dentro del almacén (`IN_STOCK_STATES`).
 */
@Entity('warehouse_pair')
@Unique('warehouse_pair_label_unique', ['labelCodeId'])
@Index('warehouse_pair_variant_state_idx', ['channelId', 'productVariantId', 'state'])
@Index('warehouse_pair_location_state_idx', ['stockLocationId', 'state'])
@Index('warehouse_pair_relocation_idx', ['channelId'], { where: '"relocationPendingAt" IS NOT NULL' })
export class WarehousePair extends VendureEntity {
    constructor(input?: DeepPartial<WarehousePair>) { super(input); }

    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) productVariantId: number;
    @Column({ type: 'int' }) labelCodeId: number;
    @Column({ type: 'int' }) receiptId: number;
    @Column({ type: 'varchar', length: 24 }) state: PairState;
    /** Ubicación de Vendure donde está el par: recepción, una percha o cuarentena. Vacía al despachar, perder o anular. */
    @Column({ type: 'int', nullable: true }) stockLocationId: number | null;
    @Column({ type: 'int', nullable: true }) orderLineId: number | null;
    /** ECOMM-205: nivel y columna dentro de la percha; vacíos si se ubicó sin elegirlos o fuera de una percha. */
    @Column({ type: 'int', nullable: true }) shelfLevel: number | null;
    @Column({ type: 'int', nullable: true }) shelfColumn: number | null;
    /** ECOMM-205: el par volvió a la percha al cancelarse su pedido y espera que alguien lo deje en su lugar. */
    @Column({ type: 'timestamp', nullable: true }) relocationPendingAt: Date | null;
}
