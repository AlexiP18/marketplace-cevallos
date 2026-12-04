/**
 * ECOMM-158: trabajo pendiente del almacén que el modal de entrada recuerda en cada inicio de sesión, aunque los avisos
 * de compra ya no estén activos (pago con PayPal) o se hayan leído. Módulo puro (lo prueba node:test).
 */
export type PendingWork = { toReview: number; toPick: number; toDispatch: number };
export type WorkItem = { id: 'review' | 'pick' | 'dispatch'; count: number; title: string; body: string; to: '/warehouse/dispatch' | '/warehouse/picking'; search?: { vista: 'despacho' } };

export const pendingWorkQuery = `query WarehousePendingWork { warehousePendingWork { toReview toPick toDispatch } }`;

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many.replace('#', String(count)));

/** Lo que queda por hacer, en el orden del flujo: revisar el pago, alistar y despachar. Sin pendientes, lista vacía. */
export function workItems(work: PendingWork | null | undefined): WorkItem[] {
    if (!work) return [];
    const items: WorkItem[] = [];
    if (work.toReview > 0) items.push({ id: 'review', count: work.toReview, to: '/warehouse/dispatch',
        title: plural(work.toReview, '1 comprobante de pago por revisar', '# comprobantes de pago por revisar'),
        body: 'Revísalo antes de que venza la reserva. Al aprobar el pago, el pedido pasa a Despacho.' });
    if (work.toPick > 0) items.push({ id: 'pick', count: work.toPick, to: '/warehouse/picking',
        title: plural(work.toPick, '1 pedido pagado por alistar', '# pedidos pagados por alistar'),
        body: 'El pago está confirmado. Escanea los pares en Bodega › Alistamiento.' });
    if (work.toDispatch > 0) items.push({ id: 'dispatch', count: work.toDispatch, to: '/warehouse/dispatch', search: { vista: 'despacho' },
        title: plural(work.toDispatch, '1 pedido alistado por despachar', '# pedidos alistados por despachar'),
        body: 'Los pares ya están alistados. Registra el envío en Pagos y despacho.' });
    return items;
}
