import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, PermissionGuard } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { Pencil, Printer } from 'lucide-react';
import { useState } from 'react';
import { layoutSummary, positionCode, positionText, shelfDiagram, type ShelfPosition } from '../shelf-layout';
import { ShelfDesigner } from './shelf-designer';
import { ShelfDiagram } from './shelf-diagram';
import { ShelfPositionPlacement } from './shelf-position-placement';
import { PlacementSaveBar, useLeaveGuard, usePlacementQueue } from './placement-save';
import { pendingAt } from './placement-queue';
import { ProductSummary } from './product-info';
import { filterShelfProducts, NO_SHELF_FILTERS, activeShelfFilters } from './shelf-product-filters';
import { ShelfProductFilterBar } from './shelf-product-filter-bar';
import { shelfProductsQuery, useWarehouseQuery, type Shelf, type ShelfCell, type ShelfProduct } from './warehouse-queries';

/**
 * ECOMM-209: detalle de una percha: sus características, su diagrama y los productos que tiene, con su posición.
 * ECOMM-214: las cajas leídas se guardan con el botón del pie, y la tabla de productos tiene filtros.
 */
export function ShelfDetailDialog({ shelf, cells, onClose, onSaved, onPrint }: { shelf: Shelf; cells: ShelfCell[]; onClose: () => void; onSaved: (message: string) => void; onPrint: (shelf: Shelf) => void }) {
    const [editing, setEditing] = useState(false);
    const [picked, setPicked] = useState<ShelfPosition | null>(null);
    const [filters, setFilters] = useState(NO_SHELF_FILTERS);
    const queue = usePlacementQueue();
    const guard = useLeaveGuard(queue, onClose);
    const { data, error, isLoading } = useWarehouseQuery<{ warehouseShelfProducts: ShelfProduct[] }>('warehouse-shelf-products', shelfProductsQuery, { shelfId: shelf.id });
    const products = data?.warehouseShelfProducts ?? [];
    // Un nivel sin columnas es un solo cuadro: reúne todas las cajas del nivel.
    const inPlace = picked ? products.filter(row => row.level === picked.level && (picked.column == null || row.column === picked.column)) : products;
    // Con un cuadro elegido, el nivel ya lo fija el diagrama.
    const applied = picked ? { ...filters, level: '' } : filters;
    const shown = filterShelfProducts(inPlace, applied);
    const pairsOf = (rows: ShelfProduct[]) => rows.reduce((sum, row) => sum + row.pairs, 0);
    const diagram = shelfDiagram(shelf, cells);
    // ECOMM-216: el dibujo cuenta también las cajas leídas que esperan «Guardar».
    const pending = pendingAt(queue.boxes, shelf.code);
    const adding = pending.reduce((sum, item) => sum + item.adding, 0);
    const variants = new Set(products.map(row => row.variantId)).size;
    const withoutQr = shelf.pairs - diagram.total;
    const pick = (position: ShelfPosition) => setPicked(current => current?.level === position.level && current.column === position.column ? null : position);
    const facts: Array<[string, string]> = [
        ['Forma', layoutSummary(shelf)],
        ['Lugares', String(diagram.rows.reduce((sum, row) => sum + row.cells.length, 0))],
        ['Variantes', String(variants)],
        ['Estado', shelf.active ? 'Activa: sus cajas se venden' : 'Inactiva'],
    ];

    return <Dialog open onOpenChange={open => { if (!open) guard.requestClose(); }}>
        <DialogContent className="max-h-[90vh] scroll-pb-24 overflow-y-auto sm:max-w-6xl" data-shelf-detail={shelf.code}>
            <DialogHeader className="pr-10">
                <DialogTitle className="text-2xl">{editing ? `Editar percha ${shelf.code}` : `Percha ${shelf.code}`}</DialogTitle>
                <DialogDescription>{editing ? 'No se puede quitar un nivel o una columna que tiene cajas: muévelas antes.' : shelf.description || 'Sin descripción.'}</DialogDescription>
            </DialogHeader>
            {editing ? <ShelfDesigner shelf={shelf} cells={cells} onCancel={() => setEditing(false)} onSaved={code => { setEditing(false); onSaved(`Percha ${code} actualizada.`); }} /> : <div className="min-w-0 space-y-5">
                {/* ECOMM-214: a la izquierda, los datos de la percha y debajo el escaneo; a la derecha, el diagrama y los
                    productos. En el celular, una sola columna: el diagrama, los datos, el escaneo y los productos. */}
                <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
                    <div className="min-w-0 space-y-2 lg:col-start-2 lg:row-start-1">
                        <ShelfDiagram layout={shelf} cells={cells} pending={pending} onPick={pick} picked={picked} />
                        <p className="text-xs text-muted-foreground">{picked ? 'Pulsa otro cuadro para cambiar de lugar, o el mismo para soltarlo.' : 'Pulsa un cuadro para ubicar cajas en ese lugar y ver solo sus productos.'}{diagram.loose > 0 ? ` ${diagram.loose === 1 ? '1 caja no tiene' : `${diagram.loose} cajas no tienen`} posición elegida.` : ''}{pending.length > 0 ? ' Los números con + y − cuentan cajas leídas que faltan por guardar.' : ''}</p>
                    </div>
                    <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                        <div className="space-y-4">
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
                    <section aria-labelledby="shelf-products-title" className="min-w-0 space-y-2 lg:col-start-2 lg:row-start-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 id="shelf-products-title" className="text-base font-semibold">Productos{picked ? ` en ${positionText(picked)}` : ' de toda la percha'}</h3>
                            {picked && <Button type="button" size="sm" variant="ghost" onClick={() => setPicked(null)}>Ver toda la percha</Button>}
                        </div>
                        {inPlace.length > 1 && <ShelfProductFilterBar rows={inPlace} filters={applied} onChange={setFilters} showLevel={!picked} />}
                        {activeShelfFilters(applied) > 0 && inPlace.length > 0 && <p className="text-sm text-muted-foreground" aria-live="polite">Se muestran {pairsOf(shown)} de {pairsOf(inPlace)} cajas.</p>}
                        {isLoading && <p className="text-sm text-muted-foreground" aria-busy="true">Cargando productos…</p>}
                        {Boolean(error) && <p role="alert" className="text-sm text-destructive">No se pudieron cargar los productos de la percha.</p>}
                        {!isLoading && !error && (shown.length ? <div className="relative max-h-[28rem] overflow-auto rounded-md border [scrollbar-width:thin]" tabIndex={0} role="region" aria-labelledby="shelf-products-title"><table className="w-full text-sm">
                            <thead className="sticky top-0 bg-muted text-left"><tr><th className="p-2">Producto</th>{!picked && <th className="p-2">Posición</th>}<th className="p-2 text-right">Cajas</th></tr></thead>
                            <tbody>{shown.map(row => <tr key={`${row.variantId}-${row.level}-${row.column}`} className="border-t">
                                <td className="p-2"><ProductSummary product={row.product} sku={row.sku} size="lg" /><Link to="/product-variants/$id" params={{ id: row.variantId } as never} className="mt-1 ml-[4.75rem] inline-flex min-h-6 items-center text-xs underline underline-offset-4">Ver variante<span className="sr-only"> {row.sku}</span></Link></td>
                                {!picked && <td className="p-2 align-top whitespace-nowrap">{positionCode(row) || 'Sin posición'}</td>}
                                <td className="p-2 text-right align-top font-medium tabular-nums">{row.pairs}{row.picked > 0 && <span className="block text-xs font-normal text-muted-foreground">{row.picked} en alistamiento</span>}{row.relocation > 0 && <span className="block text-xs font-normal text-muted-foreground">{row.relocation} por reubicar</span>}</td>
                            </tr>)}</tbody></table></div>
                            : <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{inPlace.length ? 'Ninguna caja coincide con los filtros.' : picked ? 'No hay cajas en este lugar. Las que guardes aparecen aquí.' : 'La percha está vacía. Pulsa un cuadro del diagrama para ubicar cajas.'}</p>)}
                    </section>
                </div>
            </div>}
            {!editing && <PlacementSaveBar queue={queue} />}
            {guard.dialog}
        </DialogContent>
    </Dialog>;
}
