import { Link } from '@tanstack/react-router';
import { Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { positionCode } from '../shelf-layout';
import { productKey, type PendingProduct } from './placement-queue';
import { ColorDots, productTitle, ShoeThumb } from './product-info';
import type { ShelfProduct } from './warehouse-queries';

const note = (text: string) => <span key={text} className="block text-xs font-normal text-muted-foreground">{text}</span>;
const cell = 'p-2 align-top';
/** Fondo opaco: la primera columna es fija y tapa lo que pasa por debajo al desplazar. */
const RECENT_BG = 'bg-emerald-50 dark:bg-emerald-950';

/**
 * ECOMM-209: productos de una percha o de uno de sus lugares. ECOMM-224: una tabla por pestaña («Por guardar» y «Ya
 * guardadas»), con una columna por característica. Lo guardado en esta sesión va primero y lleva su marca.
 */
export function ShelfProductTable({ rows, kind, leaving, recent, showPosition, labelledBy }: {
    rows: readonly (ShelfProduct | PendingProduct)[];
    kind: 'pending' | 'saved';
    /** Cajas guardadas que salen de su lugar al guardar, por `productKey`. */
    leaving: ReadonlyMap<string, number>;
    /** ECOMM-224: productos guardados mientras el modal está abierto, por `productKey`. */
    recent: ReadonlySet<string>;
    showPosition: boolean;
    labelledBy: string;
}) {
    const ordered = kind === 'saved' ? [...rows].sort((a, b) => Number(recent.has(productKey(b))) - Number(recent.has(productKey(a)))) : rows;
    const notes = (row: ShelfProduct | PendingProduct): ReactNode => {
        if ('moved' in row) return <>
            {row.moved > 0 && note(`${row.moved} de otro lugar`)}
            {row.confirming > 0 && note(`${row.confirming} ya estaba aquí, por reubicar`)}
            {row.failed > 0 && <span className="block text-xs font-normal text-destructive">{row.failed} no se guardó</span>}
        </>;
        const out = leaving.get(productKey(row)) ?? 0;
        return <>
            {out > 0 && note(`${out} ${out === 1 ? 'sale' : 'salen'} al guardar`)}
            {row.picked > 0 && note(`${row.picked} en alistamiento`)}
            {row.relocation > 0 && note(`${row.relocation} por reubicar`)}
        </>;
    };
    // ECOMM-224: la tabla se desplaza a lo ancho dentro de su marco, con la barra a la vista y la primera columna fija.
    return <div className="relative max-h-[32rem] overflow-auto rounded-md border [scrollbar-gutter:stable] [scrollbar-width:auto]" tabIndex={0} role="region" aria-labelledby={labelledBy} data-shelf-products={kind}>
        <table className="w-full min-w-[56rem] text-sm">
            <thead className="sticky top-0 z-20 bg-muted text-left"><tr>
                <th scope="col" className="sticky left-0 z-30 bg-muted p-2">Producto</th>
                <th scope="col" className="p-2">Color</th><th scope="col" className="p-2">Capellada</th><th scope="col" className="p-2">Suela</th>
                <th scope="col" className="p-2 text-right">Número</th>
                {showPosition && <th scope="col" className="p-2">Posición</th>}
                <th scope="col" className="p-2 text-right">Cajas</th>
            </tr></thead>
            <tbody>{ordered.map(row => {
                const product = row.product;
                const isRecent = kind === 'saved' && recent.has(productKey(row));
                return <tr key={productKey(row)} className={`border-t ${isRecent ? RECENT_BG : ''}`} data-recent={isRecent || undefined}>
                    <td className={`${cell} sticky left-0 z-10 min-w-[16rem] max-w-[22rem] ${isRecent ? RECENT_BG : 'bg-background'}`}>
                        <span className="flex min-w-0 items-start gap-3"><ShoeThumb src={product?.featuredAsset?.preview} alt="" size="md" />
                            <span className="min-w-0">
                                <span className="block font-medium [overflow-wrap:anywhere]">{productTitle(product, row.sku)}</span>
                                <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">SKU {row.sku}</span>
                                {isRecent && <span className="mt-1 inline-flex min-h-6 items-center gap-1 rounded-full border border-emerald-600/50 px-2 text-xs font-medium"><Sparkles className="size-3.5" aria-hidden="true" />Recién guardada</span>}
                                {row.variantId && <Link to="/product-variants/$id" params={{ id: row.variantId } as never} className="mt-1 flex min-h-6 items-center text-xs underline underline-offset-4">Ver variante<span className="sr-only"> {row.sku}</span></Link>}
                            </span></span>
                    </td>
                    <td className={cell}>{product?.attributes.color ? <span className="inline-flex items-center gap-1.5"><ColorDots codes={product.colorCodes} />{product.attributes.color}</span> : '—'}</td>
                    <td className={cell}>{product?.attributes.capellada || '—'}</td>
                    <td className={cell}>{product?.attributes.suela || '—'}</td>
                    <td className={`${cell} text-right tabular-nums`}>{product?.attributes.talla || '—'}</td>
                    {showPosition && <td className={`${cell} whitespace-nowrap`}>{positionCode(row) || 'Sin posición'}</td>}
                    <td className={`${cell} text-right font-medium tabular-nums`}>{kind === 'pending' ? '+' : ''}{row.pairs}{notes(row)}</td>
                </tr>;
            })}</tbody>
        </table>
    </div>;
}
