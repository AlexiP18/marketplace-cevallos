import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Unique } from 'typeorm';

/** ECOMM-201: un QR leído durante un conteo cíclico. Leerlo dos veces no cuenta dos pares. */
@Entity('warehouse_count_scan')
@Unique('warehouse_count_scan_label_unique', ['countId', 'labelCodeId'])
export class WarehouseCountScan extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseCountScan>) { super(input); }

    @Column({ type: 'int' }) countId: number;
    @Column({ type: 'int' }) labelCodeId: number;
    @Column({ type: 'int' }) actorUserId: number;
}
