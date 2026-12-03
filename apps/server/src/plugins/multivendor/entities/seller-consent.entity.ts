import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';

/**
 * ECOMM-134: evidencia de cada aceptación de un documento legal en el registro de talleres. Solo se agrega; no se
 * edita. Sobrevive al perfil del taller (la referencia pasa a nula) porque demuestra un consentimiento ya otorgado.
 */
@Entity('seller_consent')
export class SellerConsent extends VendureEntity {
    constructor(input?: DeepPartial<SellerConsent>) { super(input); }

    // Índice y clave foránea (ON DELETE SET NULL) en la migración 1791778800000.
    @Column({ type: 'int', nullable: true }) sellerProfileId: number | null;
    @Column({ type: 'varchar', length: 40 }) documentCode: string;
    @Column({ type: 'varchar', length: 20 }) documentVersion: string;
    @Column({ type: 'char', length: 64 }) documentHash: string;
    @Column({ type: 'varchar', length: 255 }) subjectEmail: string;
    @Column({ type: 'varchar', length: 20 }) subjectRuc: string;
    /** Hora del servidor al registrar la aceptación. */
    @Column({ type: 'timestamptz' }) acceptedAt: Date;
    /** Hora en que el navegador marcó la casilla, como la informó. */
    @Column({ type: 'timestamptz', nullable: true }) clientAcceptedAt: Date | null;
    @Column({ type: 'varchar', length: 64, nullable: true }) ipAddress: string | null;
    @Column({ type: 'varchar', length: 500, nullable: true }) userAgent: string | null;
    /** SHA-256 de la huella del documento con quién, cuándo y desde dónde aceptó (ver `consentEvidenceHash`). */
    @Column({ type: 'char', length: 64 }) evidenceHash: string;
}
