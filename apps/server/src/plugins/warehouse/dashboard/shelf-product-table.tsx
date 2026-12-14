import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { positionCode } from '../shelf-layout';
import { boxesText, productKey, type PendingProduct } from './placement-queue';
import { ProductSummary } from './product-info';
import type { ShelfProduct } from './warehouse-queries';

const note = (text: string) => <span key={text} className="block text-xs font-normal text-muted-foreground">{text}</span>;
const total = (rows: readonly ShelfProduct[]) => rows.reduce((sum, row) => sum + row.pairs, 0);

/**
 * ECOMM-209: productos de una percha o de uno de sus lugares. ECOMM-217: las cajas leídas que esperan «Guardar» van en su
 * propio grupo, arriba de las que ya estaban; mientras no hay ninguna, la tabla es una sola lista.
 */
export function ShelfProductTable({ saved, pending, leaving, showPosition, labelledBy }: {
    saved: readonly ShelfProduct[];
    pending: readonly PendingProduct[];
    /** Cajas guardadas que salen de su lugar al guardar, por `productKey`. */
    leaving: ReadonlyMap<string, number>;
    showPosition: boolean;
    labelledBy: string;
}) {
    const columns = showPosition ? 3 : 2;
    const group = (title: string, rows: readonly ShelfProduct[], className: string) => <tr className={className}>
        <th scope="rowgroup" colSpan={columns} className="px-2 py-2 text-left font-semibold">{title} <span className="font-normal">({boxesText(total(rows))})</span></th>
    </tr>;
    const line = (row: ShelfProduct, notes: ReactNode, sign = '') => <tr key={productKey(row)} className="border-t">
        <td className="p-2"><ProductSummary product={row.product} sku={row.sku} size="lg" />{row.variantId && <Link to="/product-variants/$id" params={{ id: row.variantId } as never} className="mt-1 ml-[4.75rem] inline-flex min-h-6 items-center text-xs underline underline-offset-4">Ver variante<span className="sr-only"> {row.sku}</span></Link>}</td>
        {showPosition && <td className="p-2 align-top whitespace-nowrap">{positionCode(row) || 'Sin posición'}</td>}
        <td className="p-2 text-right align-top font-medium tabular-nums">{sign}{row.pairs}{notes}</td>
    </tr>;
    return <div className="relative max-h-[28rem] overflow-auto rounded-md border [scrollbar-width:thin]" tabIndex={0} role="region" aria-labelledby={labelledBy} data-shelf-products>
        <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-muted text-left"><tr><th scope="col" className="p-2">Producto</th>{showPosition && <th scope="col" className="p-2">Posición</th>}<th scope="col" className="p-2 text-right">Cajas</th></tr></thead>
            {pending.length > 0 && <tbody className="border-l-4 border-l-primary bg-primary/5" data-products-pending>
                {group('Por guardar', pending, 'border-t')}
                {pending.map(row => line(row, <>
                    {row.moved > 0 && note(`${row.moved} de otro lugar`)}
                    {row.confirming > 0 && note(`${row.confirming} ya estaba aquí, por reubicar`)}
                    {row.failed > 0 && <span className="block text-xs font-normal text-destructive">{row.failed} no se guardó</span>}
                </>, '+'))}
            </tbody>}
            <tbody data-products-saved>
                {pending.length > 0 && group('Ya guardadas', saved, 'border-t-2 bg-muted/50')}
                {saved.map(row => {
                    const out = leaving.get(productKey(row)) ?? 0;
                    return line(row, <>
                        {out > 0 && note(`${out} ${out === 1 ? 'sale' : 'salen'} al guardar`)}
                        {row.picked > 0 && note(`${row.picked} en alistamiento`)}
                        {row.relocation > 0 && note(`${row.relocation} por reubicar`)}
                    </>);
                })}
                {!saved.length && <tr className="border-t"><td colSpan={columns} className="p-3 text-muted-foreground">Ninguna caja guardada para mostrar.</td></tr>}
            </tbody>
        </table>
    </div>;
}
