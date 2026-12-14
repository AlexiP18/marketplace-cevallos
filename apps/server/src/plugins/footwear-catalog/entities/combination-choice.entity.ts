import { Channel, DeepPartial, Product, VendureEntity } from '@vendure/core';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';

/**
 * ECOMM-220: combinaciones que el almacén eligió para un producto en «Gestionar variantes». Cada lista guarda los ids de
 * las opciones marcadas; `null` es «todas», también las que se agreguen después a la ficha. `excluded` son las filas
 * (color, capellada y suela) que el almacén quitó de la tabla.
 */
@Entity('footwear_combination_choice')
@Unique('footwear_combination_choice_unique', ['productId', 'channelId'])
export class FootwearCombinationChoice extends VendureEntity {
    constructor(input?: DeepPartial<FootwearCombinationChoice>) { super(input); }
    @Column() channelId: number;
    @ManyToOne(() => Channel, { nullable: false, onDelete: 'CASCADE' })
    @JoinColumn({ name: 'channelId', foreignKeyConstraintName: 'footwear_combination_choice_channelId_fkey' }) channel: Channel;
    @Column() productId: number;
    @ManyToOne(() => Product, { nullable: false, onDelete: 'CASCADE' })
    @JoinColumn({ name: 'productId', foreignKeyConstraintName: 'footwear_combination_choice_productId_fkey' }) product: Product;
    @Column({ type: 'jsonb', nullable: true }) colors: string[] | null;
    @Column({ type: 'jsonb', nullable: true }) uppers: string[] | null;
    @Column({ type: 'jsonb', nullable: true }) soles: string[] | null;
    @Column({ type: 'jsonb', nullable: true }) ranges: string[] | null;
    @Column({ type: 'jsonb', default: [] }) excluded: string[];
}
