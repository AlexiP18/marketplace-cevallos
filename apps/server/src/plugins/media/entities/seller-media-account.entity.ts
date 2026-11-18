import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

/**
 * Cuenta de Cloudinary propia de un taller (canal), ECOMM-103. Con ella, las fotos de sus productos se guardan en su
 * cuenta. El secreto se guarda cifrado y nunca se expone por la API. `lastError` registra el último traslado fallido,
 * para avisar al taller.
 */
@Entity('seller_media_account')
export class SellerMediaAccount extends VendureEntity {
    constructor(input?: DeepPartial<SellerMediaAccount>) { super(input); }

    @Index('IDX_seller_media_account_channel', { unique: true })
    @Column()
    channelId: number;

    @Column({ type: 'varchar', length: 100 })
    cloudName: string;

    @Column({ type: 'varchar', length: 100 })
    apiKey: string;

    @Column({ type: 'text', select: false })
    secretCiphertext: string;

    @Column({ type: 'timestamptz' })
    verifiedAt: Date;

    @Column({ type: 'varchar', length: 500, nullable: true })
    lastError: string | null;

    @Column({ type: 'timestamptz', nullable: true })
    lastErrorAt: Date | null;
}
