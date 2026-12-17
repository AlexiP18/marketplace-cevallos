import { Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard, useChannel, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { layoutSummary } from '../shelf-layout';
import { ShelfDesigner } from './shelf-designer';
import { ShelfDetailDialog } from './shelf-detail-dialog';
import { ShelfDiagram } from './shelf-diagram';
import { printShelfLabels } from './shelf-labels';
import { shelfMapQuery, useWarehouseQuery, type Shelf, type ShelfCell, type Unlocated } from './warehouse-queries';

const boxes = (count: number) => count === 1 ? '1 caja' : `${count} cajas`;

/**
 * ECOMM-209: pestaña «Perchas y ubicaciones». Arriba, las perchas del almacén en un carrusel de diagramas (pulsar una abre
 * su detalle); abajo, el diseñador de una percha nueva. Al guardar pregunta si se agrega otra.
 */
export function ShelvesPanel({ unlocated, onMessage, onFailure }: { unlocated: Unlocated[]; onMessage: (text: string) => void; onFailure: (text: string) => void }) {
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    const { data, error, isLoading } = useWarehouseQuery<{ warehouseShelfMap: { shelves: Shelf[]; cells: ShelfCell[] } }>('warehouse-shelf-map', shelfMapQuery);
    const shelves = data?.warehouseShelfMap.shelves ?? [];
    const cells = data?.warehouseShelfMap.cells ?? [];
    const [openId, setOpenId] = useState('');
    const [created, setCreated] = useState('');
    // Cada percha guardada empieza un diseño nuevo, con el código siguiente y la misma forma.
    const [round, setRound] = useState(0);
    const [lastColumns, setLastColumns] = useState<number[] | undefined>();
    const carousel = useRef<HTMLElement>(null);
    const designer = useRef<HTMLDivElement>(null);
    const open = shelves.find(shelf => shelf.id === openId);
    const sources = [...new Map(unlocated.map(row => [row.sourceLocationId, { id: row.sourceLocationId, name: row.sourceName }])).values()];

    const refresh = () => Promise.all(['warehouse-shelves', 'warehouse-shelf-map', 'warehouse-inventory', 'warehouse-unlocated', 'warehouse-picking'].map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
    const print = (list: Shelf[]) => void printShelfLabels(list).then(opened => { if (!opened) onFailure('El navegador bloqueó la pestaña de impresión. Permite ventanas emergentes para imprimir.'); });

    async function saved(code: string, linked: boolean, columns: number[]) {
        await refresh();
        setLastColumns(columns);
        setRound(value => value + 1);
        setCreated(code);
        onMessage(linked ? `Percha ${code} creada con su ubicación anterior; se conservaron las existencias, reservas e historial.` : `Percha ${code} creada.`);
    }
    function finish(another: boolean) {
        setCreated('');
        window.setTimeout(() => {
            if (another) designer.current?.querySelector<HTMLElement>('select, input')?.focus();
            else carousel.current?.scrollIntoView({ block: 'start' });
        }, 50);
    }

    if (error) return <p role="alert" className="text-destructive">No se pudieron cargar las perchas. Selecciona el canal de tu almacén.</p>;
    if (isLoading) return <p className="py-6 text-sm text-muted-foreground" aria-busy="true">Cargando perchas…</p>;
    return <div className="space-y-5">
        {shelves.length > 0 && <ShelfCarousel anchor={carousel} shelves={shelves} cells={cells} onOpen={setOpenId} onPrint={() => print(shelves.filter(shelf => shelf.active))} />}
        <PermissionGuard requires="UpdateSeller"><div ref={designer} data-new-shelf><Card><CardHeader><CardTitle>{shelves.length ? 'Agregar una percha' : 'Crea tu primera percha'}</CardTitle></CardHeader><CardContent>
            <ShelfDesigner key={round} initialColumns={lastColumns} codes={shelves.map(shelf => shelf.code)} sources={sources} onSaved={(code, linked, columns) => void saved(code, linked, columns)} />
        </CardContent></Card></div></PermissionGuard>
        {open && <ShelfDetailDialog shelf={open} cells={cells.filter(cell => cell.shelfId === open.id)} onClose={() => setOpenId('')} onSaved={text => { onMessage(text); void refresh(); }} onPrint={shelf => print([shelf])} />}
        <ConfirmDialog open={Boolean(created)} onOpenChange={next => { if (!next) finish(false); }} title={`Guardaste la percha ${created}`} description="¿Quieres agregar otra percha?" confirmLabel="Agregar otra" cancelLabel="No, terminar" onConfirm={() => finish(true)} />
    </div>;
}

/** Perchas en una fila con desplazamiento horizontal, como «Plantillas» en Etiquetas. */
function ShelfCarousel({ anchor, shelves, cells, onOpen, onPrint }: { anchor: RefObject<HTMLElement | null>; shelves: Shelf[]; cells: ShelfCell[]; onOpen: (id: string) => void; onPrint: () => void }) {
    const rail = useRef<HTMLUListElement>(null);
    const [edges, setEdges] = useState({ start: true, end: true });
    const update = useCallback(() => {
        const element = rail.current;
        if (element) setEdges({ start: element.scrollLeft <= 1, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1 });
    }, []);
    useEffect(() => {
        update();
        const element = rail.current;
        if (!element || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(update);
        observer.observe(element);
        return () => observer.disconnect();
    }, [shelves.length, update]);
    const page = (direction: 1 | -1) => rail.current?.scrollBy({ left: direction * rail.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const total = cells.reduce((sum, cell) => sum + cell.pairs, 0);

    return <section ref={anchor} aria-labelledby="shelf-carousel-title" className="min-w-0 scroll-mt-4 space-y-3" data-shelf-carousel>
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="shelf-carousel-title" className="text-xl font-semibold">Tus perchas <span className="text-sm font-normal text-muted-foreground">{shelves.length} · {boxes(total)} con QR</span></h2>
            <div className="flex flex-wrap items-center gap-2">
                <Link to="/warehouse/map" className="inline-flex min-h-8 items-center px-2 text-sm underline underline-offset-4">Ver el mapa completo</Link>
                {shelves.some(shelf => shelf.active) && <Button type="button" variant="outline" size="sm" onClick={onPrint}><Printer className="size-4" aria-hidden="true" />Imprimir etiquetas de perchas</Button>}
                {!(edges.start && edges.end) && <span className="flex shrink-0 gap-2">
                    <Button type="button" size="icon" variant="outline" aria-label="Perchas anteriores" disabled={edges.start} onClick={() => page(-1)}><ChevronLeft className="size-4" aria-hidden="true" /></Button>
                    <Button type="button" size="icon" variant="outline" aria-label="Perchas siguientes" disabled={edges.end} onClick={() => page(1)}><ChevronRight className="size-4" aria-hidden="true" /></Button>
                </span>}
            </div>
        </div>
        <ul ref={rail} onScroll={update} className="-mx-1 flex snap-x gap-4 overflow-x-auto p-1 pb-3 [scrollbar-width:thin]">
            {shelves.map(shelf => {
                const own = cells.filter(cell => cell.shelfId === shelf.id);
                const count = own.reduce((sum, cell) => sum + cell.pairs, 0);
                return <li key={shelf.id} className="flex w-72 max-w-[85vw] shrink-0 snap-start">
                    <button type="button" onClick={() => onOpen(shelf.id)} aria-haspopup="dialog" aria-label={`Percha ${shelf.code}: ${layoutSummary(shelf)}, ${boxes(count)}. Ver su detalle y sus productos`}
                        className="flex w-full flex-col gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none" data-shelf-card={shelf.code}>
                        <span className="flex w-full items-baseline justify-between gap-2"><span className="text-xl font-semibold">{shelf.code}</span><span className="text-sm text-muted-foreground">{boxes(count)}{shelf.active ? '' : ' · inactiva'}</span></span>
                        <span className="line-clamp-2 text-xs text-muted-foreground">{shelf.description || layoutSummary(shelf)}</span>
                        <span className="mt-auto block w-full"><ShelfDiagram layout={shelf} cells={own} compact /></span>
                    </button>
                </li>;
            })}
        </ul>
    </section>;
}
