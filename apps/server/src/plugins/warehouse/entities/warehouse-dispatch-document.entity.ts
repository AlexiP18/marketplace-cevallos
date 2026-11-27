import { DeepPartial, VendureEntity } from '@vendure/core';
import { Column, Entity, Index } from 'typeorm';
import type { DispatchDocumentKind } from '../services/dispatch-document';

/**
 * ECOMM-141: documento del despacho de un pedido de taller: guía de remisión, guía de envío (ECOMM-146) o factura electrónica. El archivo se
 * guarda como data URL en `data` (no se selecciona por defecto), igual que el comprobante de pago.
 */
@Entity('warehouse_dispatch_document')
/** ECOMM-148: un documento de cada tipo por pedido. */
@Index('UQ_warehouse_dispatch_document_order_kind', ['orderId', 'kind'], { unique: true })
export class WarehouseDispatchDocument extends VendureEntity {
    constructor(input?: DeepPartial<WarehouseDispatchDocument>) { super(input); }

    @Column({ type: 'int' }) channelId: number;
    @Column({ type: 'int' }) orderId: number;
    @Column({ type: 'varchar', length: 20 }) kind: DispatchDocumentKind;
    @Column({ type: 'varchar', length: 160 }) fileName: string;
    @Column({ type: 'varchar', length: 60 }) mimeType: string;
    @Column({ type: 'int' }) size: number;
    @Column({ type: 'varchar', length: 40, default: '' }) uploadedBy: string;
    @Column({ type: 'text', select: false }) data: string;
}
