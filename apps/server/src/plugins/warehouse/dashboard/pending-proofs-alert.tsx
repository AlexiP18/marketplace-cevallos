import { api, Button, type DashboardAlertDefinition } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';

const countQuery = `query WarehousePendingProofCount { warehousePendingProofCount }`;

/** Abre Pagos y despacho desde la alerta (con el enrutador del dashboard, sin recargar). */
function ReviewLink({ dismiss }: { dismiss: () => void }) {
    return <Button size="sm" variant="outline" render={<Link to="/warehouse/dispatch" onClick={dismiss} />}>Revisar comprobantes</Button>;
}

/**
 * Comprobantes de clientes del almacén activo que esperan revisión (ECOMM-120). El correo al taller no basta: el
 * administrador o despachador debe verlo en la campana del dashboard. Sin permiso de despacho la consulta falla y la
 * alerta no se muestra.
 */
export const pendingProofsAlert: DashboardAlertDefinition<number> = {
    id: 'warehouse-pending-payment-proofs',
    title: count => count === 1 ? '1 comprobante de pago por revisar' : `${count} comprobantes de pago por revisar`,
    description: 'Un cliente envió el comprobante de su pedido. Revísalo antes de que venza la reserva y aprueba el pago para alistar y despachar.',
    severity: 'warning',
    check: async () => {
        try { return ((await api.query(countQuery)) as { warehousePendingProofCount: number }).warehousePendingProofCount; }
        catch { return 0; }
    },
    shouldShow: count => count > 0,
    // ECOMM-144: cada 15 s, para enterarse sin recargar.
    recheckInterval: 15_000,
    actions: [{ component: ReviewLink }],
};
