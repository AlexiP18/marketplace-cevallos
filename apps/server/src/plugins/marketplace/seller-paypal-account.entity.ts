import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

/** Cuenta PayPal propia de un taller (canal). El secreto se guarda cifrado y nunca se expone por la API. */
@Entity('seller_paypal_account')
export class SellerPayPalAccount extends VendureEntity {
    constructor(input?: DeepPartial<SellerPayPalAccount>) { super(input); }

    @Index('IDX_seller_paypal_account_channel', { unique: true })
    @Column()
    channelId: number;

    @Column({ type: 'varchar', length: 200 })
    clientId: string;

    @Column({ type: 'varchar', length: 10 })
    environment: 'sandbox' | 'live';

    @Column({ type: 'text', select: false })
    secretCiphertext: string;

    @Column({ type: 'timestamptz' })
    verifiedAt: Date;
}
