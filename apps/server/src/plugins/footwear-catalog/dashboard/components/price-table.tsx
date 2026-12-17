import { api, Button } from '@vendure/dashboard';
import { useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { parseDecimal } from '../../../shared/dashboard/number-stepper';
import { MANUAL_PRICE_LIMITS } from './variant-grid';

/**
 * ECOMM-239: piezas de la tabla de precios de la ficha: la celda editable, el aviso de precios manuales y la revisión de
 * las variantes que ya existen.
 */

export const money = (cents: number) => new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(cents / 100);
const toText = (cents: number) => (cents / 100).toFixed(2);

export type CellPrice = { pvp: number; suggested: number; manual: boolean };

/** Texto escrito a centavos, o `null` si no es un precio válido dentro de los límites. */
export function parsePrice(text: string): number | null {
    const amount = parseDecimal(text);
    if (!Number.isFinite(amount)) return null;
    const cents = Math.round(amount * 100);
    return cents >= MANUAL_PRICE_LIMITS.min && cents <= MANUAL_PRICE_LIMITS.max ? cents : null;
}

/**
 * PVP de una configuración. Al salir del campo (o con Enter) se guarda: igual a la sugerencia vuelve a la sugerencia; otro
 * valor queda como precio manual. Escape deshace lo escrito. Un texto que no es un precio vuelve al valor anterior y avisa.
 */
export function PriceCell({ price, label, editable, onCommit, onInvalid }: {
    price: CellPrice;
    label: string;
    editable: boolean;
    onCommit: (cents: number | null) => void;
    onInvalid: (message: string) => void;
}) {
    const [draft, setDraft] = useState(toText(price.pvp));
    const focused = useRef(false);
    useEffect(() => { if (!focused.current) setDraft(toText(price.pvp)); }, [price.pvp]);
    if (!editable) return <span className="font-medium tabular-nums">{money(price.pvp)}</span>;

    function commit() {
        const cents = parsePrice(draft);
        if (cents === null) {
            onInvalid(`«${draft.trim() || 'vacío'}» no es un precio válido para ${label}. Escribe un PVP entre ${money(MANUAL_PRICE_LIMITS.min)} y ${money(MANUAL_PRICE_LIMITS.max)}.`);
            setDraft(toText(price.pvp));
            return;
        }
        setDraft(toText(cents));
        if (cents === price.pvp) return;
        onCommit(cents === price.suggested ? null : cents);
    }
    function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === 'Enter') { event.preventDefault(); commit(); }
        if (event.key === 'Escape') { event.preventDefault(); setDraft(toText(price.pvp)); }
    }

    return <div className="inline-flex flex-col items-end gap-1" data-price-cell={price.manual ? 'manual' : 'suggested'}>
        <input
            inputMode="decimal"
            autoComplete="off"
            value={draft}
            aria-label={`PVP de ${label}${price.manual ? ', precio manual' : ', precio sugerido'}`}
            onFocus={event => { focused.current = true; event.currentTarget.select(); }}
            onBlur={() => { focused.current = false; commit(); }}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            className={`h-9 w-24 rounded-md border bg-background px-2 text-right text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${price.manual ? 'border-foreground font-semibold' : ''}`}
        />
        {price.manual && <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-muted-foreground">
            <span className="flex flex-col items-end leading-tight"><span className="font-medium text-foreground">Manual</span><span>sugerido {money(price.suggested)}</span></span>
            <button type="button" onClick={() => onCommit(null)} title={`Volver a la sugerencia (${money(price.suggested)})`}
                aria-label={`Volver a la sugerencia de ${money(price.suggested)} en ${label}`}
                className="inline-flex size-6 items-center justify-center rounded hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <RotateCcw className="size-3.5" aria-hidden="true" />
            </button>
        </span>}
    </div>;
}

/** Cuántos precios manuales hay y el botón para volver todos a la sugerencia, con confirmación en el mismo lugar. */
export function ManualPricesBar({ visible, total, onClearAll }: { visible: number; total: number; onClearAll: () => void }) {
    const [confirming, setConfirming] = useState(false);
    useEffect(() => { if (!total) setConfirming(false); }, [total]);
    if (!total) return null;
    const hidden = total - visible;
    return <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted/30 px-3 py-2 text-sm" data-manual-prices-bar>
        <span>{visible === 1 ? '1 precio manual' : `${visible} precios manuales`}{hidden > 0 && <span className="text-muted-foreground"> y {hidden === 1 ? '1 de opciones que ya no están elegidas' : `${hidden} de opciones que ya no están elegidas`}</span>}</span>
        {confirming
            ? <span className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirmar">
                <span>¿Quitar {total === 1 ? 'el precio manual' : `los ${total} precios manuales`}? Se guarda al actualizar el producto.</span>
                <Button type="button" size="sm" variant="destructive" onClick={() => { onClearAll(); setConfirming(false); }}>Quitar</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(false)}>Cancelar</Button>
            </span>
            : <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}><RotateCcw className="size-4" aria-hidden="true" />Volver todo a la sugerencia</Button>}
    </div>;
}

type Preview = { changed: number; unchanged: number; skipped: number; examples: Array<{ variantId: string; sku: string; current: number; next: number }> };
const previewQuery = `query FootwearVariantPricePreview($productId: ID!) {
    footwearVariantPricePreview(productId: $productId) { changed unchanged skipped examples { variantId sku current next } }
}`;
const applyMutation = `mutation ApplyFootwearVariantPrices($productId: ID!) {
    applyFootwearVariantPrices(productId: $productId) { changed unchanged skipped examples { variantId sku current next } }
}`;
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const errorText = (cause: unknown) => cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'Error desconocido.';

/**
 * Las variantes guardan su precio al crearse. Este bloque pregunta al servidor cuántas cambian con la tabla guardada, lo
 * muestra con ejemplos y, tras confirmar, las actualiza. Con cambios sin guardar en la ficha no consulta: el servidor
 * usa los datos guardados.
 */
export function VariantPriceSync({ productId, dirty }: { productId: string; dirty: boolean }) {
    const client = useQueryClient();
    const [state, setState] = useState<'idle' | 'checking' | 'preview' | 'applying'>('idle');
    const [preview, setPreview] = useState<Preview | null>(null);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useEffect(() => { if (dirty) { setPreview(null); setState('idle'); } }, [dirty]);

    async function check() {
        setMessage(''); setFailure(''); setState('checking');
        try {
            const result = await api.query(previewQuery, { productId }) as { footwearVariantPricePreview: Preview };
            setPreview(result.footwearVariantPricePreview);
            setState('preview');
        } catch (cause) {
            setFailure(`No se pudo revisar: ${errorText(cause)}`);
            setState('idle');
        }
    }
    async function apply() {
        setFailure(''); setState('applying');
        try {
            const result = await api.mutate(applyMutation, { productId }) as { applyFootwearVariantPrices: Preview };
            const done = result.applyFootwearVariantPrices.changed;
            setMessage(done ? `Listo: ${plural(done, 'variante tiene', 'variantes tienen')} el precio de la tabla.` : 'Todas las variantes ya tenían el precio de la tabla.');
            setPreview(null);
            setState('idle');
            for (const key of [['footwear-variant-matrix', productId], ['footwear-variant-grid', productId], ['footwear-inventory-matrix']]) await client.invalidateQueries({ queryKey: key });
        } catch (cause) {
            setFailure(`No se aplicaron los precios: ${errorText(cause)}`);
            setState('preview');
        }
    }

    const total = preview ? preview.changed + preview.unchanged + preview.skipped : 0;
    return <section className="space-y-3 rounded-md border px-4 py-3" aria-labelledby="variant-price-sync" data-variant-price-sync>
        <div className="space-y-1">
            <h4 id="variant-price-sync" className="text-sm font-medium">Variantes que ya existen</h4>
            <p className="max-w-[65ch] text-xs text-muted-foreground" id="variant-price-sync-help">Cada variante guarda su precio cuando se crea. Si cambias la tabla, revisa cuáles cambian de precio y aplica los precios guardados.</p>
        </div>
        {dirty && <p className="text-sm" data-variant-price-dirty>Primero guarda los cambios con «Actualizar»: se aplican los precios guardados de la ficha.</p>}
        {state !== 'preview' && <Button type="button" variant="outline" size="sm" disabled={dirty} aria-busy={state === 'checking' || undefined} aria-describedby="variant-price-sync-help" onClick={() => { if (state !== 'checking') void check(); }}>
            {state === 'checking' ? 'Revisando…' : 'Revisar precios de variantes'}
        </Button>}
        {preview && state !== 'idle' && <div className="space-y-2 text-sm" data-variant-price-preview>
            <p>{preview.changed
                ? `${plural(preview.changed, 'variante cambia', 'variantes cambian')} de precio, de ${plural(total, 'variante', 'variantes')}.${preview.unchanged ? ` ${plural(preview.unchanged, 'ya tiene', 'ya tienen')} el precio de la tabla.` : ''}`
                : `Las ${plural(preview.unchanged, 'variante ya tiene', 'variantes ya tienen')} el precio de la tabla.`}
                {preview.skipped > 0 && ` ${plural(preview.skipped, 'variante queda', 'variantes quedan')} igual porque su talla no está en los rangos del producto o le falta capellada o suela.`}</p>
            {preview.examples.length > 0 && <ul className="space-y-0.5 text-xs text-muted-foreground" aria-label="Ejemplos de cambios">
                {preview.examples.map(change => <li key={change.variantId} className="tabular-nums"><span className="font-medium text-foreground">{change.sku || `Variante ${change.variantId}`}</span>: {money(change.current)} a {money(change.next)}</li>)}
                {preview.changed > preview.examples.length && <li>y {plural(preview.changed - preview.examples.length, 'más', 'más')}</li>}
            </ul>}
            <div className="flex flex-wrap gap-2">
                {preview.changed > 0 && <Button type="button" size="sm" aria-busy={state === 'applying' || undefined} onClick={() => { if (state !== 'applying') void apply(); }}>
                    {state === 'applying' ? 'Aplicando…' : `Aplicar a ${plural(preview.changed, 'variante', 'variantes')}`}
                </Button>}
                <Button type="button" size="sm" variant="outline" onClick={() => { setPreview(null); setState('idle'); }}>{preview.changed ? 'Cancelar' : 'Cerrar'}</Button>
            </div>
        </div>}
        <p role="status" className="text-sm empty:hidden" data-variant-price-status>{message}</p>
        {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
    </section>;
}

/** Si el contenido de una caja es más ancho que ella, para avisar que la tabla se desliza hacia los lados. */
export function useHorizontalOverflow(ref: RefObject<HTMLElement | null>) {
    const [overflow, setOverflow] = useState(false);
    useEffect(() => {
        const element = ref.current;
        if (!element) return;
        const check = () => setOverflow(element.scrollWidth > element.clientWidth + 1);
        check();
        const observer = new ResizeObserver(check);
        observer.observe(element);
        if (element.firstElementChild) observer.observe(element.firstElementChild);
        return () => observer.disconnect();
    }, [ref]);
    return overflow;
}

/** Tabla con desplazamiento lateral y un aviso visible cuando no cabe. */
export function ScrollTable({ children, label }: { children: ReactNode; label: string }) {
    const ref = useRef<HTMLDivElement>(null);
    const overflow = useHorizontalOverflow(ref);
    return <div className="space-y-1">
        <div ref={ref} className="overflow-x-auto rounded-md border" tabIndex={overflow ? 0 : undefined} role={overflow ? 'region' : undefined} aria-label={overflow ? label : undefined}>{children}</div>
        {overflow && <p className="text-xs text-muted-foreground" data-table-scroll-hint>Desliza la tabla hacia los lados para ver todas las columnas.</p>}
    </div>;
}
