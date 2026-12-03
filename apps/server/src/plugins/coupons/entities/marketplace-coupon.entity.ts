import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';

/**
 * Cupón de un taller (ECOMM-157): la promoción de Vendure que lo implementa y el taller dueño. Ids, no relaciones: las
 * claves foráneas están en la migración.
 */
@Entity('marketplace_coupon')
export class MarketplaceCoupon extends VendureEntity {
    constructor(input?: DeepPartial<MarketplaceCoupon>) { super(input); }

    @Column({ type: 'int', unique: true }) promotionId: number;
    @Column({ type: 'int' }) sellerProfileId: number;
    @Column({ type: 'int' }) channelId: number;
}
