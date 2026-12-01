import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';
import type { CaseDecision, CaseKind, CaseStatus } from '../reputation-rules';

/**
 * Caso de reputación que decide el GAD Cevallos (ECOMM-173). Guarda ids y no relaciones, como los strikes; las claves
 * foráneas y el índice de un reclamo abierto por pedido están en la migración.
 *
 * - `REPORT`: el taller rechazó el comprobante, liberó la reserva y reportó al cliente con un strike (`strikeId`).
 *   La evidencia (importe, referencia, motivo del rechazo y la imagen del comprobante) se copia al reportar.
 * - `CLAIM`: el cliente reclama al taller por un pedido y puede pedir un strike para el taller (`requestStrike`).
 */
@Entity('marketplace_reputation_case')
export class ReputationCase extends VendureEntity {
    constructor(input?: DeepPartial<ReputationCase>) { super(input); }

    @Column({ type: 'varchar', length: 10 }) kind: CaseKind;
    @Column({ type: 'varchar', length: 10, default: 'OPEN' }) status: CaseStatus;
    @Column({ type: 'int' }) sellerProfileId: number;
    @Column({ type: 'int' }) customerId: number;
    @Column({ type: 'int', nullable: true }) orderId: number | null;
    @Column({ type: 'varchar', length: 50 }) orderCode: string;
    @Column({ type: 'int', nullable: true }) strikeId: number | null;
    @Column({ type: 'varchar', length: 40 }) category: string;
    @Column({ type: 'text' }) description: string;
    @Column({ type: 'boolean', default: false }) requestStrike: boolean;
    /** Datos del comprobante al reportar: importe, total, entidad, referencia, motivo del rechazo y fechas. */
    @Column({ type: 'jsonb', default: {} }) evidence: Record<string, unknown>;
    /** Imagen o PDF del comprobante (data URL), copiada al reportar. Solo la lee el GAD Cevallos. */
    @Column({ type: 'text', select: false, default: '' }) proof: string;
    @Column({ type: 'int', nullable: true }) reportedByUserId: number | null;
    @Column({ type: 'varchar', length: 20, nullable: true }) decision: CaseDecision | null;
    @Column({ type: 'text', nullable: true }) decisionNote: string | null;
    @Column({ type: 'timestamptz', nullable: true }) decidedAt: Date | null;
    @Column({ type: 'int', nullable: true }) decidedByUserId: number | null;
    /** Con «Suspender la cuenta», el cliente queda bloqueado aunque tenga menos de 3 strikes, hasta «Restituir acceso». */
    @Column({ type: 'boolean', default: false }) suspended: boolean;
    @Column({ type: 'int', nullable: true }) sellerStrikeId: number | null;
}
