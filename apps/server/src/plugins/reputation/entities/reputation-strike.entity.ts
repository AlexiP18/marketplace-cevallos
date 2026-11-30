import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';
import type { StrikeStatus, StrikeTarget } from '../reputation-rules';

/**
 * Strike de reputación (ECOMM-152). Guarda ids y no relaciones: el taller es de multivendedor y el cliente y el pedido
 * de Vendure; las claves foráneas, las restricciones y el índice único por pedido están en la migración.
 *
 * - `SELLER`: `sellerProfileId` es el taller que recibe el strike; lo registra el GAD Cevallos.
 * - `CUSTOMER`: `customerId` es el cliente que lo recibe y `sellerProfileId` el taller que lo registra.
 */
@Entity('marketplace_reputation_strike')
export class ReputationStrike extends VendureEntity {
    constructor(input?: DeepPartial<ReputationStrike>) { super(input); }

    @Column({ type: 'varchar', length: 10 }) target: StrikeTarget;
    @Column({ type: 'int' }) sellerProfileId: number;
    @Column({ type: 'int', nullable: true }) customerId: number | null;
    @Column({ type: 'int', nullable: true }) orderId: number | null;
    /** Se conserva aunque el pedido se elimine, para el historial. */
    @Column({ type: 'varchar', length: 50, nullable: true }) orderCode: string | null;
    @Column({ type: 'varchar', length: 40 }) category: string;
    @Column({ type: 'text' }) reason: string;
    @Column({ type: 'varchar', length: 10, default: 'ACTIVE' }) status: StrikeStatus;
    @Column({ type: 'int', nullable: true }) issuedByUserId: number | null;
    @Column({ type: 'timestamptz', nullable: true }) closedAt: Date | null;
    @Column({ type: 'text', nullable: true }) closedReason: string | null;
    @Column({ type: 'int', nullable: true }) closedByUserId: number | null;
}
