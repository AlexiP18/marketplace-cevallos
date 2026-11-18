import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

/**
 * Copia del sistema de una foto trasladada a la cuenta de un taller (ECOMM-103). Se borra pasado `deleteAfter`, cuando
 * ya no la usan las páginas que la tienda guarda en caché con la URL anterior.
 */
@Entity('media_pending_deletion')
export class MediaPendingDeletion extends VendureEntity {
    constructor(input?: DeepPartial<MediaPendingDeletion>) { super(input); }

    @Column({ type: 'varchar', length: 600 })
    identifier: string;

    @Index('IDX_media_pending_deletion_after')
    @Column({ type: 'timestamptz' })
    deleteAfter: Date;
}
