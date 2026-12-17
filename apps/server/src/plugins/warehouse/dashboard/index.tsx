import { defineDashboardExtension } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { Boxes, ClipboardCheck, History, LayoutGrid, MapPin, ScanSearch } from 'lucide-react';
import { WarehousePage } from './warehouse-page';
import { ControlPage } from './control-page';
import { DispatchPage } from './dispatch-page';
import { ShelfMapPage } from './shelf-map-page';
import { ReservationCountdown } from './reservation-countdown';
import { pendingProofsAlert } from './pending-proofs-alert';
import { PendingReviewNotice } from './pending-review-notice';

defineDashboardExtension({
    alerts: [pendingProofsAlert],
    // ECOMM-141: aviso al iniciar sesión cuando hay pagos por revisar.
    customProviders: [{ id: 'warehouse-pending-review-notice', location: 'layout', component: PendingReviewNotice }],
    pageBlocks: [{
        // ECOMM-214: el servidor rechaza el stock escrito en la ficha de la variante; se registra en Bodega, con su kardex.
        id: 'warehouse-variant-stock-link', title: 'Stock', location: { pageId: 'product-variant-detail', column: 'main', position: { blockId: 'stock', order: 'replace' } },
        component: () => <p className="max-w-[65ch] text-sm text-muted-foreground">El stock de esta variante se registra en Bodega, para que cada par tenga su QR y su percha. <Link to="/warehouse/receipts" search={{ pestana: 'movimiento' } as never} className="font-medium text-foreground underline underline-offset-4">Reponer o ajustar stock</Link></p>,
    }, { id: 'warehouse-order-reservation-clock', title: 'Reserva de existencias', location: { pageId: 'order-detail', column: 'side', position: { blockId: 'state', order: 'after' } }, component: ({ context }) => <ReservationCountdown orderId={String(context.entity.id)} /> }],
    navSections: [{ id: 'warehouse', title: 'Bodega', icon: Boxes, order: 56 }],
    routes: [
        { path: '/warehouse/dispatch', navMenuItem: { sectionId: 'warehouse', id: 'warehouse-dispatch', title: 'Pagos y despacho', icon: ClipboardCheck, requiresPermission: 'ManageWarehouseDispatch' }, loader: () => ({ breadcrumb: 'Pagos y despacho' }), component: DispatchPage },
        { path: '/warehouse/receipts', navMenuItem: { sectionId: 'warehouse', id: 'warehouse-receipts', title: 'Recepción y perchas', icon: MapPin, requiresPermission: 'ReadProduct' }, loader: () => ({ breadcrumb: 'Recepción y perchas' }), component: () => <WarehousePage tab="receipts" /> },
        // ECOMM-205: mapa de perchas por nivel y columna, con la tabla de cajas filtrada.
        { path: '/warehouse/map', navMenuItem: { sectionId: 'warehouse', id: 'warehouse-map', title: 'Mapa de perchas', icon: LayoutGrid, requiresPermission: 'ReadProduct' }, loader: () => ({ breadcrumb: 'Mapa de perchas' }), component: ShelfMapPage },
        // ECOMM-201: incidencias de un par, devoluciones y conteo cíclico.
        { path: '/warehouse/control', navMenuItem: { sectionId: 'warehouse', id: 'warehouse-control', title: 'Control de pares', icon: ScanSearch, requiresPermission: 'ReadProduct' }, loader: () => ({ breadcrumb: 'Control de pares' }), component: ControlPage },
        { path: '/warehouse/picking', navMenuItem: { sectionId: 'warehouse', id: 'warehouse-picking', title: 'Alistamiento', icon: ClipboardCheck, requiresPermission: 'ReadOrder' }, loader: () => ({ breadcrumb: 'Alistamiento' }), component: () => <WarehousePage tab="picking" /> },
        { path: '/warehouse/kardex', navMenuItem: { sectionId: 'warehouse', id: 'warehouse-kardex', title: 'Kardex', icon: History, requiresPermission: 'ReadOrder' }, loader: () => ({ breadcrumb: 'Kardex' }), component: () => <WarehousePage tab="kardex" /> },
    ],
    // ECOMM-104: en el celular solo caben 2 o 3 columnas; primero lo que el taller necesita para despachar. «Actualizado
    // en» (fijada al inicio por Vendure) se oculta y se muestra la fecha del pedido. Cada usuario puede cambiarlo.
    dataTables: [{
        pageId: 'order-list',
        viewOptionDefaults: {
            columnVisibility: { updatedAt: false, orderPlacedAt: true },
            columnOrder: ['code', 'customer', 'state', 'totalWithTax', 'orderPlacedAt', 'total'],
        },
    }],
});
