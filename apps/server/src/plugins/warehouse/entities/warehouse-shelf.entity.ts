import { Channel, DeepPartial, StockLocation, VendureEntity } from '@vendure/core';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

@Entity('warehouse_shelf')
@Index('warehouse_shelf_channel_code_key', ['channel', 'code'], { unique: true })
export class WarehouseShelf extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseShelf>) { super(input); }

    @ManyToOne(() => Channel, { onDelete: 'RESTRICT', nullable: false })
    @JoinColumn({ foreignKeyConstraintName: 'warehouse_shelf_channel_fk' })
    channel: Channel;

    @Index('warehouse_shelf_stock_location_unique', { unique: true })
    @ManyToOne(() => StockLocation, { onDelete: 'RESTRICT', nullable: false })
    @JoinColumn({ foreignKeyConstraintName: 'warehouse_shelf_stockLocationId_fkey' })
    stockLocation: StockLocation;

    @Column({ type: 'varchar', length: 60 })
    code: string;

    @Column({ type: 'varchar', length: 255, default: '' })
    description: string;

    /** ECOMM-200: contenido del QR de la etiqueta de la percha. Es opaco y no cambia aunque se renombre la percha. */
    @Index('warehouse_shelf_scan_code_unique', { unique: true })
    @Column({ type: 'varchar', length: 42, default: () => "'SBS1:' || gen_random_uuid()" })
    scanCode: string;

    @Column({ type: 'boolean', default: true })
    active: boolean;

    /** ECOMM-205: niveles de la percha (el 1 es el de abajo). */
    @Column({ type: 'int', default: 1 })
    levels: number;

    /** ECOMM-205: columnas de cada nivel; vacío si ningún nivel tiene columnas, y 0 en un nivel sin columnas. */
    @Column({ type: 'int', array: true, default: () => "'{}'" })
    columnsPerLevel: number[];
}
