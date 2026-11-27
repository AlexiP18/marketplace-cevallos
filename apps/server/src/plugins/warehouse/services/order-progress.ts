/**
 * ECOMM-143: avance de un pedido para el comprador, por taller. Módulo puro: lo usan el servicio de Bodega y las pruebas.
 * Pendiente de pago → Pago en revisión (comprobante enviado) → Pago aprobado → Alistamiento (pares escaneados) →
 * Despachado → Entregado. Un pedido de varios talleres va al ritmo del más atrasado; los cancelados no cuentan.
 */
export const ORDER_STAGES = ['PENDING_PAYMENT', 'PAYMENT_REVIEW', 'PAYMENT_APPROVED', 'PICKING', 'SHIPPED', 'DELIVERED'] as const;
export type OrderStage = typeof ORDER_STAGES[number] | 'CANCELLED';

export type WorkshopOrderRow = { code: string; state: string; workshop: string | null; pairs: number; scanned: number; proof: string | null };
export type WorkshopProgress = { orderCode: string; workshop: string; stage: OrderStage; pairs: number; scanned: number };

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

export function orderProgress(rows: WorkshopOrderRow[]) {
    const workshops: WorkshopProgress[] = rows.map(row => ({
        orderCode: row.code, workshop: row.workshop ?? '', stage: workshopStage(row), pairs: Number(row.pairs) || 0, scanned: Math.min(Number(row.scanned) || 0, Number(row.pairs) || 0),
    }));
    return { stage: overallStage(workshops.map(item => item.stage)), workshops };
}
