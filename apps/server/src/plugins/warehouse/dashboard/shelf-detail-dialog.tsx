import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, PermissionGuard, Tabs, TabsContent, TabsList, TabsTrigger } from '@vendure/dashboard';
import { Pencil, Printer } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildVocabulary, type WorkshopVocabularyValue } from '../../footwear-catalog/catalog-vocabulary';
import { layoutSummary, positionText, shelfDiagram, type ShelfPosition } from '../shelf-layout';
import { ShelfDesigner } from './shelf-designer';
import { ShelfDiagram } from './shelf-diagram';
import { ShelfPositionPlacement } from './shelf-position-placement';
import { PlacementSaveBar, useLeaveGuard, usePlacementQueue } from './placement-save';
import { boxesText, leavingProducts, pendingAt, pendingProducts } from './placement-queue';
import { filterShelfProducts, NO_SHELF_FILTERS, activeShelfFilters } from './shelf-product-filters';
import { ShelfProductFilterBar } from './shelf-product-filter-bar';
import { ShelfProductTable } from './shelf-product-table';
import { shelfProductsQuery, useWarehouseQuery, workshopVocabularyQuery, type Shelf, type ShelfCell, type ShelfProduct } from './warehouse-queries';

/**
 * ECOMM-209: detalle de una percha: sus características, su diagrama y los productos que tiene, con su posición.
 * ECOMM-214: las cajas leídas se guardan con el botón del pie, y la tabla de productos tiene filtros. ECOMM-217: el
 * encabezado y el pie no se mueven, y la tabla separa las cajas leídas sin guardar de las que ya estaban en el lugar.
 * ECOMM-224: las dos listas van en pestañas; leer una caja abre «Por guardar» y terminar de guardar abre «Ya guardadas».
 */
export function ShelfDetailDialog({ shelf, cells, onClose, onSaved, onPrint }: { shelf: Shelf; cells: ShelfCell[]; onClose: () => void; onSaved: (message: string) => void; onPrint: (shelf: Shelf) => void }) {
    const [editing, setEditing] = useState(false);
    const [picked, setPicked] = useState<ShelfPosition | null>(null);
    const [filters, setFilters] = useState(NO_SHELF_FILTERS);
    const queue = usePlacementQueue();
    const guard = useLeaveGuard(queue, onClose);
    const { data, error, isLoading } = useWarehouseQuery<{ warehouseShelfProducts: ShelfProduct[] }>('warehouse-shelf-products', shelfProductsQuery, { shelfId: shelf.id });
    const products = data?.warehouseShelfProducts ?? [];
    const vocabulary = useWarehouseQuery<{ workshopCatalogValues: WorkshopVocabularyValue[] }>('warehouse-workshop-vocabulary', workshopVocabularyQuery);
    const ranges = useMemo(() => buildVocabulary(vocabulary.data?.workshopCatalogValues ?? []).ranges, [vocabulary.data]);
    const [tab, setTab] = useState<'pending' | 'saved'>('saved');
    // Un nivel sin columnas es un solo cuadro: reúne todas las cajas del nivel.
    const atPlace = <T extends ShelfProduct>(rows: T[]) => picked ? rows.filter(row => row.level === picked.level && (picked.column == null || row.column === picked.column)) : rows;
    const inPlace = atPlace(products);
    const waiting = atPlace(pendingProducts(queue.boxes, shelf.code));
    const all = [...waiting, ...inPlace];
    // Con un cuadro elegido, el nivel ya lo fija el diagrama.
    const applied = picked ? { ...filters, level: '' } : filters;
    const shown = filterShelfProducts(inPlace, applied, ranges);
    const shownWaiting = filterShelfProducts(waiting, applied, ranges);
    const recent = new Set(queue.recent.filter(key => key.startsWith(`${shelf.code}|`)).map(key => key.slice(shelf.code.length + 1)));
    const pairsOf = (rows: ShelfProduct[]) => rows.reduce((sum, row) => sum + row.pairs, 0);
    const leaving = leavingProducts(queue.boxes, shelf.code);
    const diagram = shelfDiagram(shelf, cells);
    // ECOMM-216: el dibujo cuenta también las cajas leídas que esperan «Guardar».
    const pending = pendingAt(queue.boxes, shelf.code);
    const adding = pending.reduce((sum, item) => sum + item.adding, 0);
    const variants = new Set(products.map(row => row.variantId)).size;
    const withoutQr = shelf.pairs - diagram.total;
    // ECOMM-217: pulsar el cuadro elegido no lo suelta: se pulsa para ver sus productos mientras se leen cajas.
    // ECOMM-224: otro lugar tiene otros productos: los filtros vuelven a empezar.
    const pick = (position: ShelfPosition) => {
        if (picked?.level !== position.level || picked?.column !== position.column) setFilters(NO_SHELF_FILTERS);
        setPicked({ ...position });
    };
    const waitingBoxes = pairsOf(waiting);
    const seenBoxes = useRef(waitingBoxes);
    useEffect(() => {
        if (waitingBoxes > seenBoxes.current) setTab('pending');
        seenBoxes.current = waitingBoxes;
    }, [waitingBoxes]);
    useEffect(() => { if (queue.rounds) setTab('saved'); }, [queue.rounds]);
    const productsSection = useRef<HTMLElement>(null);
    const showProducts = () => { productsSection.current?.scrollIntoView({ block: 'start' }); productsSection.current?.focus({ preventScroll: true }); };
    const facts: Array<[string, string]> = [
        ['Forma', layoutSummary(shelf)],
        ['Lugares', String(diagram.rows.reduce((sum, row) => sum + row.cells.length, 0))],
        ['Variantes', String(variants)],
        ['Estado', shelf.active ? 'Activa: sus cajas se venden' : 'Inactiva'],
    ];

    return <Dialog open onOpenChange={open => { if (!open) guard.requestClose(); }}>
        <DialogContent className="flex h-[94vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(96vw,92rem)]" data-shelf-detail={shelf.code}>
            <DialogHeader className="shrink-0 border-b px-4 py-4 pr-14 sm:px-6 sm:pr-14" data-shelf-detail-header>
                <DialogTitle className="text-2xl">{editing ? `Editar percha ${shelf.code}` : `Percha ${shelf.code}`}</DialogTitle>
                <DialogDescription>{editing ? 'No se puede quitar un nivel o una columna que tiene cajas: muévelas antes.' : shelf.description || 'Sin descripción.'}</DialogDescription>
            </DialogHeader>
            {editing ? <ShelfDesigner pinned shelf={shelf} cells={cells} onCancel={() => setEditing(false)} onSaved={code => { setEditing(false); onSaved(`Percha ${code} actualizada.`); }} /> : <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6" data-shelf-detail-body>
                {/* ECOMM-214: a la izquierda, los datos de la percha y debajo el escaneo; a la derecha, el diagrama y los
                    productos. En el celular, una sola columna: el diagrama, los datos, el escaneo y los productos. */}
                <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
                    <div className="min-w-0 space-y-2 lg:col-start-2 lg:row-start-1">
                        <ShelfDiagram layout={shelf} cells={cells} pending={pending} onPick={pick} picked={picked} releasable={false} />
                        <p className="text-xs text-muted-foreground">{picked ? `${positionText(picked).replace(/^./, letter => letter.toUpperCase())}: ${boxesText(pairsOf(inPlace))} ${pairsOf(inPlace) === 1 ? 'guardada' : 'guardadas'}${waiting.length ? ` y ${pairsOf(waiting)} por guardar` : ''}. Pulsa otro cuadro para cambiar de lugar.` : 'Pulsa un cuadro para ubicar cajas en ese lugar y ver solo sus productos.'}{diagram.loose > 0 ? ` ${diagram.loose === 1 ? '1 caja no tiene' : `${diagram.loose} cajas no tienen`} posición elegida.` : ''}{pending.length > 0 ? ' Los números con + y − cuentan cajas leídas que faltan por guardar.' : ''}</p>
                        {picked && <Button type="button" size="sm" variant="outline" className="lg:hidden" onClick={showProducts}>Ver productos de este lugar</Button>}
                    </div>
                    <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                        {/* En el celular, con un lugar elegido, siguen el escaneo y sus productos. */}
                        <div className={`space-y-4 ${picked ? 'max-lg:hidden' : ''}`}>
                            <p><strong className="block text-4xl font-semibold tabular-nums">{diagram.total}</strong><span className="text-sm text-muted-foreground">{diagram.total === 1 ? 'caja con QR' : 'cajas con QR'}</span>{adding > 0 && <span className="block text-sm font-medium">{adding === 1 ? '1 leída, falta guardarla' : `${adding} leídas, falta guardarlas`}</span>}</p>
                            <dl className="space-y-1.5 text-sm">{facts.map(([term, value]) => <div key={term} className="flex justify-between gap-3 border-b pb-1.5"><dt className="text-muted-foreground">{term}</dt><dd className="text-right">{value}</dd></div>)}</dl>
                            {diagram.relocation > 0 && <p className="text-sm">{diagram.relocation === 1 ? '1 caja está' : `${diagram.relocation} cajas están`} por reubicar.</p>}
                            {withoutQr > 0 && <p className="text-sm text-muted-foreground">{withoutQr === 1 ? 'Además hay 1 par' : `Además hay ${withoutQr} pares`} sin QR. Dáselo en «Ingresos con QR».</p>}
                            <div className="flex flex-wrap gap-2">
                                <PermissionGuard requires="UpdateSeller"><Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" aria-hidden="true" />Editar percha</Button></PermissionGuard>
                                <Button type="button" size="sm" variant="outline" onClick={() => onPrint(shelf)}><Printer className="size-4" aria-hidden="true" />Imprimir etiqueta</Button>
                            </div>
                        </div>
                        <PermissionGuard requires="ReadProduct"><ShelfPositionPlacement shelf={shelf} position={picked} queue={queue} /></PermissionGuard>
                    </div>
                    <section ref={productsSection} tabIndex={-1} aria-labelledby="shelf-products-title" className="min-w-0 space-y-2 lg:col-start-2 lg:row-start-2 focus:outline-none">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 id="shelf-products-title" className="text-base font-semibold">Productos{picked ? ` en ${positionText(picked)}` : ' de toda la percha'}</h3>
                            {picked && <Button type="button" size="sm" variant="ghost" onClick={() => { setPicked(null); setFilters(NO_SHELF_FILTERS); }}>Ver toda la percha</Button>}
                        </div>
                        {(all.length > 1 || activeShelfFilters(applied) > 0) && <ShelfProductFilterBar rows={all} filters={applied} onChange={setFilters} showLevel={!picked} ranges={ranges} />}
                        {activeShelfFilters(applied) > 0 && all.length > 0 && <p className="text-sm text-muted-foreground" aria-live="polite">Se muestran {pairsOf([...shownWaiting, ...shown])} de {pairsOf(all)} cajas.</p>}
                        {isLoading && <p className="text-sm text-muted-foreground" aria-busy="true">Cargando productos…</p>}
                        {Boolean(error) && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los productos de la percha.</p>}
                        {!isLoading && !error && <Tabs value={tab} onValueChange={value => setTab(value as 'pending' | 'saved')} className="gap-3" data-shelf-product-tabs>
                            <TabsList className="h-auto! w-full justify-start gap-1 p-1 sm:w-auto">
                                <TabsTrigger value="pending" className="min-h-9 px-3" data-tab-pending>Por guardar ({pairsOf(shownWaiting)})</TabsTrigger>
                                <TabsTrigger value="saved" className="min-h-9 px-3" data-tab-saved>Ya guardadas ({pairsOf(shown)})</TabsTrigger>
                            </TabsList>
                            <TabsContent value="pending">{shownWaiting.length
                                ? <ShelfProductTable kind="pending" rows={shownWaiting} leaving={leaving} recent={recent} showPosition={!picked} labelledBy="shelf-products-title" />
                                : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{waiting.length ? 'Ninguna caja leída coincide con los filtros.' : picked ? 'No hay cajas leídas para este lugar. Lee el QR de una caja y aparece aquí hasta que la guardes.' : 'No hay cajas leídas. Pulsa un cuadro del diagrama y lee el QR de las cajas que vas a guardar.'}</p>}</TabsContent>
                            <TabsContent value="saved">{shown.length
                                ? <ShelfProductTable kind="saved" rows={shown} leaving={leaving} recent={recent} showPosition={!picked} labelledBy="shelf-products-title" />
                                : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{inPlace.length ? 'Ninguna caja guardada coincide con los filtros.' : picked ? 'No hay cajas guardadas en este lugar.' : 'La percha está vacía. Pulsa un cuadro del diagrama para ubicar cajas.'}</p>}</TabsContent>
                        </Tabs>}
                    </section>
                </div>
            </div>}
            {!editing && <PlacementSaveBar queue={queue} onClose={guard.requestClose} />}
            {guard.dialog}
        </DialogContent>
    </Dialog>;
}
