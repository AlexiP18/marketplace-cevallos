import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import type { WorkshopSize } from '../size-chart';
import { SellerProfile } from './seller-profile.entity';

/** Tabla de tallas de un taller (ECOMM-73): largo del pie, en mm, que calza cada número con su horma. */
@Entity('workshop_size_chart')
export class WorkshopSizeChart extends VendureEntity {
    constructor(input?: DeepPartial<WorkshopSizeChart>) { super(input); }

    @OneToOne(() => SellerProfile, { onDelete: 'CASCADE' })
    @JoinColumn()
    sellerProfile: SellerProfile;

    @Column({ type: 'simple-json' })
    sizes: WorkshopSize[];
}
