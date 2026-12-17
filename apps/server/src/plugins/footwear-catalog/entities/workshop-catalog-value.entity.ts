import { Channel, DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import type { VocabularyKind } from '../catalog-vocabulary';

/**
 * ECOMM-186: estilo, suela, capellada o rango de talla propio de un taller (su canal). Un rango con el código de uno
 * común guarda el desde/hasta que el taller le dio a ese rango. ECOMM-187: una fila con el código de un valor común
 * también guarda si el taller lo ocultó o lo eliminó.
 */
@Entity('workshop_catalog_value')
@Unique('workshop_catalog_value_unique', ['channelId', 'kind', 'value'])
export class WorkshopCatalogValue extends VendureEntity {
    constructor(input?: DeepPartial<WorkshopCatalogValue>) { super(input); }
    @Index('workshop_catalog_value_channel') @Column() channelId: number;
    @ManyToOne(() => Channel, { nullable: false, onDelete: 'CASCADE' })
    @JoinColumn({ name: 'channelId', foreignKeyConstraintName: 'workshop_catalog_value_channelId_fkey' }) channel: Channel;
    @Column({ type: 'varchar', length: 20 }) kind: VocabularyKind;
    @Column({ type: 'varchar', length: 60 }) value: string;
    @Column({ type: 'varchar', length: 60 }) label: string;
    @Column({ type: 'int', nullable: true }) sizeFrom: number | null;
    @Column({ type: 'int', nullable: true }) sizeTo: number | null;
    /** ECOMM-187: oculto en las listas del taller; sigue valiendo en los productos que ya lo tienen. */
    @Column({ type: 'boolean', default: false }) hidden: boolean;
    /** ECOMM-187: valor común que el taller eliminó (la fila guarda solo esa marca). */
    @Column({ type: 'boolean', default: false }) removed: boolean;
    /** ECOMM-195: código HEX (#rrggbb) de un color propio de la paleta del taller. */
    @Column({ type: 'varchar', length: 7, nullable: true }) colorCode: string | null;
}
