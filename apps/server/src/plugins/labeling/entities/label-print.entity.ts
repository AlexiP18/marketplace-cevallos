import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';

/**
 * ECOMM-205: cada impresión de las etiquetas de un lote ya emitido (el ingreso de bodega): quién la pidió, cuándo y
 * cuántas etiquetas. Reimprimir usa los mismos QR, así que no crea pares ni suma stock; este registro deja el rastro.
 */
@Entity('label_print')
@Index('label_print_batch_idx', ['channelId', 'batchId'])
export class LabelPrint extends VendureEntity {
    constructor(input?: DeepPartial<LabelPrint>) { super(input); }
    @Column() channelId: number;
    @Column({ type: 'uuid' }) batchId: string;
    @Column() actorUserId: number;
    @Column() labels: number;
}
