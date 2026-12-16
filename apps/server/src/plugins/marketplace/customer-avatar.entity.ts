import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

/** ECOMM-228: foto de perfil del cliente, ya recortada y en WebP de 320 px. Una por cliente. */
@Entity('customer_avatar')
export class CustomerAvatar extends VendureEntity {
    constructor(input?: DeepPartial<CustomerAvatar>) { super(input); }

    @Index('IDX_customer_avatar_customer', { unique: true })
    @Column()
    customerId: number;

    @Column({ type: 'varchar', length: 20 })
    mimeType: string;

    @Column({ type: 'bytea' })
    data: Buffer;

    @Column({ type: 'int' })
    bytes: number;
}
