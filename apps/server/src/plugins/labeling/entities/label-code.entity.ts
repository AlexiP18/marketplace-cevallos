import { Channel, DeepPartial, ProductVariant, VendureEntity } from '@vendure/core';
import { Check, Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';

@Entity('label_code')
@Unique('label_code_public_unique', ['code'])
@Unique('label_code_batch_pair_unique', ['batchId', 'pairIndex'])
@Check('label_code_pairIndex_check', '"pairIndex" >= 0')
@Check('label_code_format', "code ~ '^SBX1:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'")
@Check('label_code_barcode_format', `"barcode" IS NULL OR "barcode" ~ '^SBC[0-9]{12}$'`)
@Index('label_code_barcode_unique', ['barcode'], { unique: true, where: '"barcode" IS NOT NULL' })
export class LabelCode extends VendureEntity {
    constructor(input?: DeepPartial<LabelCode>) { super(input); }
    @Column({ length: 42 }) code: string;
    /** ECOMM-207: código de barras corto de la caja (`SBC`, al azar). Vacío en los códigos emitidos antes: se asigna al reimprimirlos. */
    @Column({ type: 'varchar', length: 15, nullable: true }) barcode: string | null;
    @Column({ type: 'uuid' }) batchId: string;
    @Column() pairIndex: number;
    @Column({ default: false }) ready: boolean;
    @Index('label_code_variant_idx')
    @Column() productVariantId: number;
    @Column() channelId: number;
    /** ECOMM-202: el QR se reemplazó (etiqueta dañada): deja de servir y `replacedById` apunta al nuevo. */
    @Column({ type: 'timestamp', nullable: true }) voidedAt: Date | null;
    /** ECOMM-208: primera vez que la etiqueta de este código salió en un PDF; null si nunca se imprimió. */
    @Column({ type: 'timestamp', nullable: true }) printedAt: Date | null;
    @Column({ type: 'int', nullable: true }) replacedById: number | null;
    @ManyToOne(() => ProductVariant, { nullable: false, onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'productVariantId', foreignKeyConstraintName: 'label_code_variant_fkey' }) variant: ProductVariant;
    @ManyToOne(() => Channel, { nullable: false, onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'channelId', foreignKeyConstraintName: 'label_code_channel_fkey' }) channel: Channel;
}
