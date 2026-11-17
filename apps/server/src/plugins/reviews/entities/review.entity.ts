import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';
import type { ReviewKind, ReviewStatus } from '../review-rules';

/**
 * Reseña de un producto o de un taller (ECOMM-78). Guarda ids y no relaciones: el producto y el cliente son de Vendure
 * y el taller de multivendedor; las claves foráneas y los índices únicos están en la migración.
 */
@Entity('marketplace_review')
export class Review extends VendureEntity {
    constructor(input?: DeepPartial<Review>) { super(input); }

    @Column({ type: 'varchar', length: 10 }) kind: ReviewKind;
    @Column({ type: 'int', nullable: true }) productId: number | null;
    @Column({ type: 'int' }) sellerProfileId: number;
    @Column({ type: 'int' }) customerId: number;
    @Column({ type: 'smallint' }) rating: number;
    @Column({ type: 'varchar', length: 120, default: '' }) title: string;
    @Column({ type: 'text' }) body: string;
    @Column({ type: 'varchar', length: 10, default: 'PUBLISHED' }) status: ReviewStatus;
    @Column({ type: 'varchar', length: 300, nullable: true }) hiddenReason: string | null;
    @Column({ type: 'text', nullable: true }) response: string | null;
    @Column({ type: 'timestamptz', nullable: true }) respondedAt: Date | null;
}
