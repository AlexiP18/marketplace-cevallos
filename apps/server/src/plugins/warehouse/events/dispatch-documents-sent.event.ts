import { ID, RequestContext, VendureEvent } from '@vendure/core';

export type DispatchDocumentAttachment = { fileName: string; mimeType: string; base64: string };
export type DispatchSummary = { carrier: string; trackingCode: string; trackingUrl: string; shippingCost: number | null; weightKg: number | null; packageValue: number | null };

/**
 * ECOMM-141: el taller envía al comprador los documentos del despacho (guías de remisión y factura electrónica). Lleva
 * los archivos para que Notificaciones los adjunte sin leer las tablas de Bodega.
 */
export class DispatchDocumentsSentEvent extends VendureEvent {
    constructor(public ctx: RequestContext, public orderId: ID, public dispatch: DispatchSummary, public documents: DispatchDocumentAttachment[]) {
        super();
    }
}
