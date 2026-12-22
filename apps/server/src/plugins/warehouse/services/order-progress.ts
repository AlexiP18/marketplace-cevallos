/**
 * ECOMM-143: avance de un pedido para el comprador, por taller. Módulo puro: lo usan el servicio de Bodega y las pruebas.
 * Pendiente de pago → Pago en revisión (comprobante enviado) → Pago aprobado → Alistamiento (pares escaneados) →
 * Despachado → Entregado. Un pedido de varios talleres va al ritmo del más atrasado; los cancelados no cuentan.
 */
export const ORDER_STAGES = ['PENDING_PAYMENT', 'PAYMENT_REVIEW', 'PAYMENT_APPROVED', 'PICKING', 'SHIPPED', 'DELIVERED'] as const;
export type OrderStage = typeof ORDER_STAGES[number] | 'CANCELLED';

export type WorkshopOrderRow = {
    code: string; state: string; workshop: string | null; pairs: number; scanned: number; proof: string | null;
    /** ECOMM-147: taller y motivo del rechazo del comprobante, si lo hubo. */
    channelId?: number | null; reason?: string | null; reviewedAt?: string | null;
    /** ECOMM-247: logo del taller. */
    logoId?: number | null; logoPreview?: string | null;
};
/** ECOMM-147: comprobante rechazado por el taller. `sellerChannelId` es interno (no está en el esquema GraphQL). */
export type ProofRejection = { reason: string; reviewedAt: string | null; sellerChannelId: number | null; rebuy: Array<{ productVariantId: string; quantity: number }> };
/** `approvedAt` (ECOMM-189): cuándo aprobó el taller el comprobante; null sin comprobante aprobado (PayPal, sin pagar o cancelado). */
export type WorkshopProgress = { orderCode: string; workshop: string; stage: OrderStage; pairs: number; scanned: number; rejection: ProofRejection | null; approvedAt: string | null; logo: { id: number; preview: string } | null };

export function workshopStage(row: Pick<WorkshopOrderRow, 'state' | 'scanned' | 'proof'>): OrderStage {
    switch (row.state) {
        case 'Cancelled': return 'CANCELLED';
        case 'Delivered': case 'PartiallyDelivered': return 'DELIVERED';
        case 'Shipped': case 'PartiallyShipped': return 'SHIPPED';
        case 'PaymentSettled': case 'PaymentAuthorized': case 'PartiallyFulfilled': return row.scanned > 0 ? 'PICKING' : 'PAYMENT_APPROVED';
        default: return row.proof === 'PENDING' ? 'PAYMENT_REVIEW' : 'PENDING_PAYMENT';
    }
}

/** Avance general: el del taller más atrasado entre los que siguen vigentes. */
export function overallStage(stages: OrderStage[]): OrderStage {
    const live = stages.filter(stage => stage !== 'CANCELLED');
    if (!live.length) return stages.length ? 'CANCELLED' : 'PENDING_PAYMENT';
    return live.reduce((slowest, stage) => (ORDER_STAGES.indexOf(stage as typeof ORDER_STAGES[number]) < ORDER_STAGES.indexOf(slowest as typeof ORDER_STAGES[number]) ? stage : slowest));
}

/** ECOMM-189: el taller aprobó el comprobante (no un pago con PayPal, que no pasa por su revisión) y su pedido sigue vigente. */
export function proofApprovedAt(row: Pick<WorkshopOrderRow, 'state' | 'proof' | 'reviewedAt'>): string | null {
    if (row.state === 'Cancelled' || row.proof !== 'APPROVED') return null;
    return row.reviewedAt ?? null;
}

/** ECOMM-147: solo un comprobante rechazado que canceló el pedido del taller (no uno vencido sin revisar). */
export function proofRejection(row: WorkshopOrderRow): ProofRejection | null {
    if (row.state !== 'Cancelled' || row.proof !== 'REJECTED') return null;
    return { reason: (row.reason ?? '').trim() || 'El taller no indicó el motivo.', reviewedAt: row.reviewedAt ?? null, sellerChannelId: row.channelId ?? null, rebuy: [] };
}

export function orderProgress(rows: WorkshopOrderRow[]) {
    const workshops: WorkshopProgress[] = rows.map(row => ({
        orderCode: row.code, workshop: row.workshop ?? '', stage: workshopStage(row), pairs: Number(row.pairs) || 0, scanned: Math.min(Number(row.scanned) || 0, Number(row.pairs) || 0),
        rejection: proofRejection(row),
        approvedAt: proofApprovedAt(row),
        logo: row.logoId && row.logoPreview ? { id: row.logoId, preview: row.logoPreview } : null,
    }));
    return { stage: overallStage(workshops.map(item => item.stage)), workshops };
}
