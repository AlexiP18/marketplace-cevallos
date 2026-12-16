import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity } from 'typeorm';

/** Decisión de un taller sobre una campaña (ECOMM-235): se suma o no participa. Sin fila, todavía no decide. El índice único (campaña, taller) está en la migración. */
@Entity('season_campaign_workshop')
export class SeasonCampaignWorkshop extends VendureEntity {
    constructor(input?: DeepPartial<SeasonCampaignWorkshop>) { super(input); }

    @Column({ type: 'int' }) campaignId: number;
    @Column({ type: 'int' }) sellerProfileId: number;
    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'boolean' }) joined: boolean;
    /** Administrador que decidió, para el historial. */
    @Column({ type: 'int', nullable: true }) decidedById: number | null;
}
