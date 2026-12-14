import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index, Unique } from 'typeorm';

/**
 * ECOMM-200: ingreso de pares a la bodega. Agrupa los pares serializados que nacen juntos y guarda la clave de
 * idempotencia: repetir la misma solicitud devuelve este ingreso y no vuelve a sumar stock.
 * `kind` es INGRESO (suma stock) o SERIALIZACION (da código a pares que ya estaban en una percha y no mueve stock).
 */
@Entity('warehouse_receipt')
@Unique('warehouse_receipt_key_unique', ['channelId', 'idempotencyKey'])
@Unique('warehouse_receipt_label_batch_unique', ['labelBatchId'])
export class WarehouseReceipt extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseReceipt>) { super(input); }

    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'varchar', length: 100 }) idempotencyKey: string;
    @Column({ type: 'varchar', length: 16 }) kind: 'INGRESO' | 'SERIALIZACION';
    @Index('warehouse_receipt_variant_idx')
    @Column({ type: 'int' }) productVariantId: number;
    @Column({ type: 'int' }) quantity: number;
    /** Lote de `label_code` con los QR de este ingreso: imprimir de nuevo usa el mismo lote y los mismos códigos. */
    @Column({ type: 'uuid' }) labelBatchId: string;
    /** Ubicación de los pares al registrarse: la de recepción en un ingreso, la percha en una serialización. */
    @Column({ type: 'int' }) stockLocationId: number;
    /** ECOMM-214: percha a la que se piensan llevar los pares. No los ubica: solo prepara el lector. */
    @Column({ type: 'int', nullable: true }) destinationShelfId: number | null;
    @Column({ type: 'int' }) actorUserId: number;
    @Column({ type: 'varchar', length: 500 }) reason: string;
    /** ECOMM-212: ingresos unidos en uno solo: comparten identificador y nombre. */
    @Index('warehouse_receipt_group_idx', { where: '"groupId" IS NOT NULL' })
    @Column({ type: 'uuid', nullable: true }) groupId: string | null;
    @Column({ type: 'varchar', length: 120, nullable: true }) groupName: string | null;
}
