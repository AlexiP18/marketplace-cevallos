import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

/**
 * ECOMM-200: historial inmutable de un par (un trigger impide UPDATE y DELETE). Registra cada cambio de estado o de
 * ubicación con quién lo hizo y, si lo hubo, el asiento del kardex de Vendure que lo acompañó en la misma transacción.
 * `labelCodeId` identifica el QR aunque el código no tenga par (stock anterior a la serialización).
 */
@Entity('warehouse_pair_event')
@Index('warehouse_pair_event_label_idx', ['labelCodeId'])
@Index('warehouse_pair_event_request_unique', ['channelId', 'requestKey'], { unique: true, where: '"requestKey" IS NOT NULL' })
export class WarehousePairEvent extends VendureEntity {
    constructor(input?: DeepPartial<WarehousePairEvent>) { super(input); }

    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) labelCodeId: number;
    @Column({ type: 'int', nullable: true }) pairId: number | null;
    /** RECIBIDO, SERIALIZADO, UBICADO, TRASLADADO, ALISTADO, LIBERADO, DESPACHADO y, desde ECOMM-201, AISLADO, RECLASIFICADO, REUBICADO, BAJA, PERDIDO, ENCONTRADO, DEVUELTO o CAMBIO. */
    @Column({ type: 'varchar', length: 24 }) type: string;
    @Column({ type: 'varchar', length: 24, nullable: true }) fromState: string | null;
    @Column({ type: 'varchar', length: 24, nullable: true }) toState: string | null;
    @Column({ type: 'int', nullable: true }) stockLocationId: number | null;
    @Column({ type: 'int', nullable: true }) orderLineId: number | null;
    @Column({ type: 'int' }) actorUserId: number;
    /** Clave de solicitud: un reintento con la misma clave no repite el cambio. */
    @Column({ type: 'varchar', length: 100, nullable: true }) requestKey: string | null;
    @Column({ type: 'int', nullable: true }) stockMovementId: number | null;
    @Column({ type: 'varchar', length: 500, default: '' }) note: string;
}
