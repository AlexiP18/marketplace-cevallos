import { Asset, DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import type { WorkshopBackgroundType } from '../workshop-theme';
import type { WorkshopSchedule } from '../workshop-schedule';
import { SellerProfile } from './seller-profile.entity';

/** Personalización de la página pública de un taller (ECOMM-68). Sin fila, la tienda usa el diseño por defecto. */
@Entity('workshop_storefront')
export class WorkshopStorefront extends VendureEntity {
    constructor(input?: DeepPartial<WorkshopStorefront>) { super(input); }

    @OneToOne(() => SellerProfile, { onDelete: 'CASCADE' })
    @JoinColumn()
    sellerProfile: SellerProfile;

    @Column({ type: 'varchar', length: 10 }) backgroundType: WorkshopBackgroundType;
    @Column({ type: 'varchar', length: 40 }) backgroundPreset: string;
    @Column({ type: 'varchar', length: 7 }) gradientFrom: string;
    @Column({ type: 'varchar', length: 7 }) gradientTo: string;
    @Column({ type: 'smallint' }) gradientAngle: number;
    @Column({ type: 'varchar', length: 7 }) solidColor: string;

    @ManyToOne(() => Asset, { eager: true, nullable: true, onDelete: 'SET NULL' })
    @JoinColumn()
    backgroundImage?: Asset | null;

    @Column({ type: 'smallint' }) overlayOpacity: number;
    @Column({ type: 'varchar', length: 7 }) primaryColor: string;
    @Column({ type: 'varchar', length: 7 }) accentColor: string;
    @Column({ type: 'varchar', length: 140, default: '' }) tagline: string;
    @Column({ type: 'text', default: '' }) about: string;
    @Column({ type: 'varchar', length: 200, default: '' }) schedule: string;
    /** ECOMM-139: horario por días; `schedule` guarda su texto para la tienda. */
    @Column({ type: 'jsonb', nullable: true }) scheduleRules: WorkshopSchedule | null;
    @Column({ type: 'boolean', default: true }) showAddress: boolean;
    @Column({ type: 'boolean', default: true }) showPhone: boolean;
    /** ECOMM-121: correo de contacto (el de administración del perfil) en la página pública. */
    @Column({ type: 'boolean', default: true }) showEmail: boolean;
    @Column({ type: 'boolean', default: true }) showWhatsapp: boolean;
    @Column({ type: 'boolean', default: true }) showSocial: boolean;
    @Column({ type: 'boolean', default: true }) showWholesaleLink: boolean;
}
