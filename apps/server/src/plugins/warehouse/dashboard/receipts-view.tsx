import { Button, PermissionGuard, Tabs, TabsContent, TabsList, TabsTrigger, useChannel, useQueryClient } from '@vendure/dashboard';
import { Boxes, ScanLine } from 'lucide-react';
import { useState } from 'react';
import { MoveBoxes } from './move-boxes';
import { RecentReceiptsCard, SerializationCard } from './pair-operations';
import { pendingOrders, type PendingReception } from './pending-reception';
import { PendingReceptionPanel } from './pending-reception-panel';
import { ShelvesPanel } from './shelves-panel';
import { StockMovementForm } from './stock-movement-form';
import { LocatedStockDialog, PlacementDialog } from './stock-dialogs';
import { useActionToast } from '../../shared/dashboard/action-toast';
import {
    inventoryQuery,
    lookupScan,
    messageOf,
    pendingReceptionQuery,
    relocationTasksQuery,
    shelvesQuery,
    unlocatedQuery,
    useWarehouseQuery,
    type RelocationTask,
    type ScanLookup,
    type Shelf,
    type Stock,
    type Unlocated,
} from './warehouse-queries';

/** ECOMM-209: pestañas de la página, en el orden del trabajo. `?pestana=` abre una directamente. */
const TABS = ['perchas', 'movimiento', 'ingresos', 'trasladar'] as const;
type TabId = typeof TABS[number];
/** ECOMM-212: modales de «Perchas y ubicaciones». Antes eran pestañas: `?pestana=ubicar` y `?pestana=existencias` los abren. */
const MODALS = ['ubicar', 'existencias'] as const;
type ModalId = typeof MODALS[number];
const requested = (search: string) => new URLSearchParams(search).get('pestana')?.replace(/"/g, '');
const tabFrom = (search: string): TabId => TABS.find(id => id === requested(search)) ?? 'perchas';
const modalFrom = (search: string): ModalId | null => MODALS.find(id => id === requested(search)) ?? null;
/** ECOMM-221: `?orden=` llega desde un ingreso y abre esa orden en «Perchas y ubicaciones». */
const orderFrom = (search: string) => new URLSearchParams(search).get('orden')?.replace(/"/g, '') ?? '';
const tabClass = 'h-8 grow px-3';

export function ReceiptsView() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data: shelvesData, error: shelvesError } = useWarehouseQuery<{ warehouseShelves: Shelf[] }>('warehouse-shelves', shelvesQuery);
    const { data: stockData, isLoading: stockLoading } = useWarehouseQuery<{ warehouseInventory: Stock[] }>('warehouse-inventory', inventoryQuery);
    const { data: unlocatedData } = useWarehouseQuery<{ warehouseUnlocatedStock: Unlocated[] }>('warehouse-unlocated', unlocatedQuery);
    const { data: pendingData, error: pendingError } = useWarehouseQuery<{ warehousePendingReception: PendingReception }>('warehouse-pending', pendingReceptionQuery);
    const { data: relocationData } = useWarehouseQuery<{ warehouseRelocationTasks: RelocationTask[] }>('warehouse-relocation', relocationTasksQuery);
    const [tab, setTab] = useState<TabId>(() => tabFrom(window.location.search));
    const [modal, setModal] = useState<ModalId | null>(() => modalFrom(window.location.search));
    const [focusOrder, setFocusOrder] = useState(() => orderFrom(window.location.search));
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    const unlocatedRows = unlocatedData?.warehouseUnlocatedStock ?? [];
    const pending = pendingData?.warehousePendingReception;
    const pendingPairs = pending ? pendingOrders(pending).reduce((sum, order) => sum + order.pairs, 0) : 0;

    /** Lee un código y aplica la variante encontrada al formulario indicado. */
    async function scanInto(code: string, apply: (found: ScanLookup) => string | { text: string; error?: boolean }) {
        setMessage('');
        setFailure('');
        try {
            const result = apply(await lookupScan(code));
            if (typeof result === 'string') setMessage(result);
            else if (result.error) setFailure(result.text);
            else setMessage(result.text);
        } catch (error) { setFailure(messageOf(error)); }
    }
    function openTab(next: TabId) {
        setTab(next);
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${next === 'perchas' ? '' : `?pestana=${next}`}`);
    }
    function openModal(next: ModalId | null) {
        setModal(next);
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${next ? `?pestana=${next}` : ''}`);
    }
    /** Consultas que cambian con un ingreso, un ajuste o un traslado, incluidos los diagramas de las perchas y las tablas de ingreso y traslado. */
    const refreshStock = () => Promise.all(['warehouse-inventory', 'warehouse-unlocated', 'warehouse-pending', 'warehouse-shelves', 'warehouse-shelf-map', 'warehouse-shelf-products', 'warehouse-movable', 'warehouse-receipt-grid', 'warehouse-kardex', 'warehouse-receipts', 'warehouse-serialization'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));

    const linkButton = 'inline-flex min-h-6 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
    const relocations = relocationData?.warehouseRelocationTasks.length ?? 0;
    return <div className="mx-auto max-w-7xl space-y-5 p-6">
        <div><h1 className="text-2xl font-semibold">Recepción física y perchas</h1><p className="max-w-[75ch] text-sm text-muted-foreground">Canal: {activeChannel?.code || 'Selecciona tu almacén'}. Cada par ingresado recibe su propio QR y espera en recepción, sin venderse, hasta que se escanea al dejarlo en su percha.</p></div>
        {shelvesError && <p role="alert" className="text-destructive">No se pudieron cargar las perchas. Selecciona el canal de tu almacén.</p>}
        {shelvesData && !shelvesData.warehouseShelves.length && <p role="alert" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
            <strong>Este almacén aún no tiene perchas.</strong> La tienda solo vende los pares ubicados en una percha activa: crea la primera en {tab === 'perchas' ? '«Perchas y ubicaciones»' : <button type="button" className={linkButton} onClick={() => openTab('perchas')}>Perchas y ubicaciones</button>} y después ubica tu stock en ella.
        </p>}
        {pendingPairs > 0 && tab !== 'perchas' && <p role="status" className="rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
            <strong>{pendingPairs === 1 ? '1 par sin percha no se vende.' : `${pendingPairs} pares sin percha no se venden.`}</strong> Elígelos en <button type="button" className={linkButton} onClick={() => openTab('perchas')}>Perchas y ubicaciones</button> para generar sus etiquetas y ubicarlos.
        </p>}
        {/* ECOMM-209: una pestaña por tarea. Los paneles siguen montados para no perder lo escrito ni la percha elegida al
            cambiar de pestaña; los escáneres solo existen en la pestaña visible, así la cámara se apaga. */}
        <Tabs value={tab} onValueChange={value => openTab(value as TabId)} className="gap-4" data-receipts-tabs>
            <TabsList className="h-auto! w-full flex-wrap justify-start gap-1 p-1">
                <TabsTrigger value="perchas" data-tour="shelves" className={tabClass}>Perchas y ubicaciones</TabsTrigger>
                <TabsTrigger value="movimiento" data-tour="stock-movement" className={tabClass}>Reponer o ajustar stock</TabsTrigger>
                <TabsTrigger value="ingresos" data-tour="receipts" className={tabClass}>Ingresos con QR</TabsTrigger>
                <TabsTrigger value="trasladar" data-tour="move-stock" className={tabClass}>Trasladar entre perchas</TabsTrigger>
            </TabsList>
            <TabsContent value="perchas" keepMounted className="space-y-5">
                <div className="flex flex-wrap gap-2">
                    <PermissionGuard requires="ReadProduct"><Button type="button" variant="outline" aria-haspopup="dialog" data-tour="place-boxes" onClick={() => openModal('ubicar')}><ScanLine className="size-4" aria-hidden="true" />Ubicar cajas escaneando{relocations > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">{relocations}<span className="sr-only"> por reubicar</span></span>}</Button></PermissionGuard>
                    <Button type="button" variant="outline" aria-haspopup="dialog" data-tour="located-stock" onClick={() => openModal('existencias')}><Boxes className="size-4" aria-hidden="true" />Existencias ubicadas</Button>
                </div>
                <PermissionGuard requires="ReadProduct">{Boolean(pendingError) && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los pares sin percha. Recarga la página para intentarlo de nuevo.</p>}</PermissionGuard>
                {pending && <PendingReceptionPanel data={pending} focusOrder={focusOrder} onFocused={() => setFocusOrder('')} onPlace={() => openModal('ubicar')} onMessage={setMessage} onFailure={setFailure} />}
                <ShelvesPanel unlocated={unlocatedRows} onMessage={setMessage} onFailure={setFailure} />
            </TabsContent>
            <TabsContent value="movimiento" keepMounted>
                <StockMovementForm shelves={shelvesData?.warehouseShelves ?? []} active={tab === 'movimiento'} scanInto={scanInto} refresh={refreshStock} onOpenOrder={orderId => { openTab('perchas'); setFocusOrder(orderId); }} onMessage={setMessage} onFailure={setFailure} />
            </TabsContent>
            <TabsContent value="ingresos" keepMounted className="space-y-5"><RecentReceiptsCard /><SerializationCard /></TabsContent>
            <TabsContent value="trasladar" keepMounted>
                <PermissionGuard requires="ReadProduct"><MoveBoxes active={tab === 'trasladar'} onMessage={setMessage} onFailure={setFailure} /></PermissionGuard>
            </TabsContent>
        </Tabs>
        {modal === 'ubicar' && <PlacementDialog shelves={shelvesData?.warehouseShelves ?? []} unlocated={unlocatedRows} scanInto={scanInto} onClose={() => openModal(null)} onMessage={setMessage} onFailure={setFailure} />}
        {modal === 'existencias' && <LocatedStockDialog stock={stockData?.warehouseInventory ?? []} loading={stockLoading} scanInto={scanInto} onClose={() => openModal(null)} />}
    </div>;
}
