import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';

/**
 * Campaña de temporada del superadministrador (ECOMM-235). Las fechas y el estado viven aquí; el descuento y el envío
 * gratis son dos promociones de Vendure que el servicio mantiene al día (`promotionId`, `shippingPromotionId`). Ids, no
 * relaciones: las claves foráneas están en la migración.
 */
@Entity('season_campaign')
export class SeasonCampaign extends VendureEntity {
    constructor(input?: DeepPartial<SeasonCampaign>) { super(input); }

    @Column({ type: 'varchar', length: 60 }) name: string;
    @Column({ type: 'int', nullable: true }) percent: number | null;
    /** Monto mínimo del carrito para el envío gratis, en centavos; nulo, sin envío gratis. */
    @Column({ type: 'int', nullable: true }) freeShippingMinimum: number | null;
    @Column({ type: 'timestamp' }) startsAt: Date;
    @Column({ type: 'timestamp' }) endsAt: Date;
    @Column({ type: 'boolean', default: true }) enabled: boolean;
    @Column({ type: 'int', nullable: true }) promotionId: number | null;
    @Column({ type: 'int', nullable: true }) shippingPromotionId: number | null;
    @Column({ type: 'timestamp', nullable: true }) deletedAt: Date | null;
}
