import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useChannel, useQueryClient } from '@vendure/dashboard';
import { useBlocker } from '@tanstack/react-router';
import { positionCode } from '../shelf-layout';
import { ChevronDown, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { boxesText, boxOrigin, queueSummary, stageBox, targetText, withSavedBox, withSavedProduct, type PlacementTarget, type QueuedBox, type StageOutcome } from './placement-queue';
import { ProductSummary } from './product-info';
import { useRefreshPairs } from './use-refresh-pairs';
import { lookupScan, messageOf, placePairMutation, type Shelf, type ShelfCell, type ShelfProduct } from './warehouse-queries';

/** Última lectura, para la tarjeta bajo el lector. */
export type LastReading = { id: number; code: string; text: string; box?: QueuedBox; error?: string };
const LAST_READING_MS = 8000;
/** Un solo aviso de lectura a la vez: apilados tapaban los cuadros de la percha. */
const READING_TOAST = 'lectura-de-caja';
export const shortCode = (code: string) => code.length > 14 ? `…${code.slice(-12)}` : code;
const OUTCOME_TEXT: Record<StageOutcome, string> = { added: 'Lista para guardar en', moved: 'Cambió de lugar: irá a', repeated: 'Ya estaba en la lista para', 'already-there': 'Ya está guardada en' };

/**
 * ECOMM-214: cajas leídas que esperan «Guardar». Leer una caja solo consulta cuál es; nada cambia en el almacén hasta
 * guardar. Las lecturas se atienden en orden, así una pistola rápida no pierde cajas y cada una conserva el destino que
 * tenía al leerse. Al guardar, lo que falla se queda en la lista con su motivo.
 */
export function usePlacementQueue() {
    const refresh = useRefreshPairs();
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    const order = useRef<Promise<unknown>>(Promise.resolve());
    const current = useRef<QueuedBox[]>([]);
    const readings = useRef(0);
    const [boxes, setBoxes] = useState<QueuedBox[]>([]);
    const [reading, setReading] = useState(0);
    const [saving, setSaving] = useState(false);
    const [last, setLast] = useState<LastReading | null>(null);
    // ECOMM-224: lo guardado mientras el modal está abierto («percha|SKU|posición») y cuántas veces terminó un guardado.
    const [recent, setRecent] = useState<string[]>([]);
    const [rounds, setRounds] = useState(0);
    const update = (next: QueuedBox[]) => { current.current = next; setBoxes(next); };

    // La última lectura se quita sola; un rechazo se queda hasta la siguiente, porque hay que resolverlo.
    useEffect(() => {
        if (!last || last.error) return;
        const timer = window.setTimeout(() => setLast(null), LAST_READING_MS);
        return () => window.clearTimeout(timer);
    }, [last]);

    async function read(raw: string, target: PlacementTarget) {
        const id = ++readings.current;
        try {
            const found = await lookupScan(raw);
            if (found.placementError || !found.pairCode) throw new Error(found.placementError || 'Ese código no identifica una caja.');
            const place = { state: found.pairState ?? null, shelfCode: found.pairShelfCode ?? null, position: found.pairPosition ?? null, relocationPending: Boolean(found.relocationPending) };
            const box: QueuedBox = { code: found.pairCode, sku: found.sku, product: found.product ?? null, target, from: boxOrigin(place) };
            const { queue, outcome } = stageBox(current.current, box, place);
            update(queue);
            const text = `${OUTCOME_TEXT[outcome]} ${targetText(target)}`;
            setLast({ id, code: box.code, text, box });
            // ECOMM-212: aviso arriba a la derecha con el calzado de la caja.
            showActionToast(text, 'success', <ProductSummary product={box.product} sku={box.sku} />, READING_TOAST);
            return true;
        } catch (cause) {
            const error = messageOf(cause);
            setLast({ id, code: raw, text: `Caja ${shortCode(raw)}`, error });
            showActionToast(`No se leyó la caja ${shortCode(raw)}`, 'error', error, READING_TOAST);
            return false;
        } finally { setReading(count => count - 1); }
    }
    function stage(code: string, target: PlacementTarget): Promise<boolean> {
        setReading(count => count + 1);
        const job = order.current.then(() => read(code, target));
        order.current = job;
        return job;
    }
    /** Guarda las cajas una por una. Devuelve `true` si no quedó ninguna pendiente. */
    async function save() {
        if (saving) return false;
        setSaving(true);
        // Una lectura en curso entra en este guardado.
        await order.current;
        const batch = [...current.current].reverse();
        const saved: QueuedBox[] = [];
        // ECOMM-224: una consulta que salió antes de guardar volvería con la tabla vieja y taparía lo guardado.
        await Promise.all(['warehouse-shelf-map', 'warehouse-shelf-products'].map(key => client.cancelQueries({ queryKey: [key, activeChannel?.id] })));
        for (const box of batch) {
            const { shelf, level, column } = box.target;
            try {
                await api.mutate(placePairMutation, { input: { code: box.code, shelf, level, column } });
                saved.push(box);
                client.setQueriesData<{ warehouseShelfMap: { shelves: Shelf[]; cells: ShelfCell[] } }>({ queryKey: ['warehouse-shelf-map', activeChannel?.id] }, data => data && { ...data, warehouseShelfMap: withSavedBox(data.warehouseShelfMap, box) });
                // ECOMM-217: también en la tabla de productos de las perchas abiertas.
                const shelves = client.getQueriesData<{ warehouseShelfMap: { shelves: Shelf[] } }>({ queryKey: ['warehouse-shelf-map', activeChannel?.id] }).flatMap(([, data]) => data?.warehouseShelfMap.shelves ?? []);
                for (const [key, data] of client.getQueriesData<{ warehouseShelfProducts: ShelfProduct[] }>({ queryKey: ['warehouse-shelf-products', activeChannel?.id] })) {
                    const code = shelves.find(item => item.id === (key[2] as { shelfId?: string } | undefined)?.shelfId)?.code;
                    if (data && code) client.setQueryData(key, { ...data, warehouseShelfProducts: withSavedProduct(data.warehouseShelfProducts, code, box) });
                }
                update(current.current.filter(item => item !== box));
            } catch (cause) { update(current.current.map(item => item === box ? { ...box, error: messageOf(cause) } : item)); }
        }
        setSaving(false); setLast(null);
        if (saved.length) {
            setRecent(keys => [...new Set([...saved.map(box => `${box.target.shelfCode}|${box.sku}|${positionCode(box.target)}`), ...keys])]);
            setRounds(count => count + 1);
        }
        void refresh();
        const failed = batch.length - saved.length;
        if (saved.length) showActionToast(`${boxesText(saved.length)} ${saved.length === 1 ? 'guardada' : 'guardadas'} en ${queueSummary([...saved].reverse())}`, 'success');
        if (failed) showActionToast(`${boxesText(failed)} sin guardar`, 'error', 'El motivo está junto a cada caja de la lista.');
        return failed === 0;
    }
    return {
        boxes, reading: reading > 0, saving, last, stage, save, recent, rounds,
        remove: (code: string) => update(current.current.filter(box => box.code !== code)),
        clear: () => { update([]); setLast(null); },
    };
}
export type PlacementQueue = ReturnType<typeof usePlacementQueue>;

/**
 * Barra fija al pie del modal: cuántas cajas faltan por guardar, la lista si se pide y el botón de guardar. ECOMM-217: con
 * `onClose` es el pie del modal, siempre a la vista, y lleva «Cerrar»; sin él aparece solo con cajas por guardar.
 */
export function PlacementSaveBar({ queue, onClose }: { queue: PlacementQueue; onClose?: () => void }) {
    const [open, setOpen] = useState(false);
    const { boxes, saving } = queue;
    const failed = boxes.filter(box => box.error).length;
    useEffect(() => { if (failed) setOpen(true); }, [failed]);
    if (!boxes.length && !onClose) return null;
    const place = onClose ? 'shrink-0 px-4 sm:px-6' : 'sticky -bottom-6 -mx-6 -mb-6 px-6 shadow-[0_-4px_12px_-8px_rgb(0_0_0/0.4)]';
    return <section aria-label="Cajas por guardar" className={`z-20 space-y-3 rounded-b-xl border-t bg-background py-4 ${place}`} data-placement-save>
        {open && boxes.length > 0 && <ul id="placement-queue-list" className="max-h-52 divide-y overflow-y-auto rounded-md border [scrollbar-width:thin]" aria-label="Cajas leídas" tabIndex={0}>{boxes.map(box => <li key={box.code} className="flex items-start justify-between gap-3 p-2">
            <span className="min-w-0"><ProductSummary product={box.product} sku={box.sku} size="sm" />{box.error && <span className="mt-1 block text-sm text-destructive">No se guardó: {box.error}</span>}</span>
            <span className="flex shrink-0 items-center gap-2 text-sm"><span className="whitespace-nowrap">{targetText(box.target)}</span>
                <Button type="button" size="icon" variant="ghost" disabled={saving} aria-label={`Quitar de la lista la caja ${shortCode(box.code)}`} onClick={() => queue.remove(box.code)}><Trash2 className="size-4" aria-hidden="true" /></Button></span>
        </li>)}</ul>}
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 basis-48 text-sm" aria-live="polite">{boxes.length ? <><strong>{boxesText(boxes.length)} por guardar</strong> en {queueSummary(boxes)}</> : <span className="text-muted-foreground">No hay cajas por guardar.</span>}</p>
            <div className="flex flex-wrap gap-2">
                {onClose && <Button type="button" variant="outline" onClick={onClose}>Cerrar</Button>}
                {boxes.length > 0 && <><Button type="button" variant="ghost" aria-expanded={open} aria-controls={open ? 'placement-queue-list' : undefined} onClick={() => setOpen(value => !value)}>{open ? 'Ocultar cajas' : 'Ver cajas'}<ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" /></Button>
                <Button type="button" aria-busy={saving || undefined} onClick={() => void queue.save()}>{saving ? 'Guardando…' : `Guardar ${boxesText(boxes.length)}`}</Button></>}
            </div>
        </div>
    </section>;
}

/**
 * ECOMM-214: al salir con cajas sin guardar (cerrar el modal, seguir un enlace o volver atrás), pregunta qué hacer. Al
 * cerrar la pestaña pregunta el navegador.
 */
export function useLeaveGuard(queue: PlacementQueue, onClose: () => void) {
    const [asking, setAsking] = useState(false);
    const count = queue.boxes.length;
    const pending = useRef(false);
    pending.current = count > 0;
    const blocker = useBlocker({ shouldBlockFn: () => pending.current, enableBeforeUnload: () => pending.current, withResolver: true });
    const navigating = blocker.status === 'blocked';
    function leave() {
        pending.current = false;
        queue.clear(); setAsking(false);
        if (navigating) blocker.proceed(); else onClose();
    }
    const stay = () => { setAsking(false); if (navigating) blocker.reset(); };
    const requestClose = () => { if (queue.saving) return; if (count) setAsking(true); else onClose(); };
    const dialog = (asking || navigating) && <Dialog open onOpenChange={open => { if (!open && !queue.saving) stay(); }}><DialogContent className="shadow-2xl ring-1 ring-foreground/20 sm:max-w-lg" data-unsaved-boxes>
        <DialogHeader><DialogTitle>{queue.saving ? 'Guardando las cajas' : `${boxesText(count)} sin guardar`}</DialogTitle><DialogDescription>{queue.saving ? 'Espera un momento.' : <>{count === 1 ? 'Ya la leíste, pero sigue' : 'Ya las leíste, pero siguen'} donde {count === 1 ? 'estaba' : 'estaban'} hasta que guardes. ¿Quieres guardar antes de salir?</>}</DialogDescription></DialogHeader>
        <DialogFooter className="sm:flex-wrap">
            <Button type="button" variant="ghost" disabled={queue.saving} onClick={stay}>Seguir ubicando</Button>
            <Button type="button" variant="outline" disabled={queue.saving} onClick={leave}>Salir sin guardar</Button>
            <Button type="button" aria-busy={queue.saving || undefined} onClick={() => void queue.save().then(ok => { if (ok) leave(); else stay(); })}>{queue.saving ? 'Guardando…' : 'Guardar y salir'}</Button>
        </DialogFooter>
    </DialogContent></Dialog>;
    return { requestClose, dialog };
}
