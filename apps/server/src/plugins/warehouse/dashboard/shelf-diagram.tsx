import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { positionText, shelfDiagram, type DiagramCell, type ShelfCellCount, type ShelfLayout, type ShelfPendingCount, type ShelfPosition } from '../shelf-layout';

/** Con más columnas que estas, la tarjeta del carrusel resume el nivel en un solo cuadro. */
const COMPACT_COLUMNS = 6;
const boxes = (count: number) => count === 1 ? '1 caja' : `${count} cajas`;
const pendingText = ({ adding, leaving }: DiagramCell) => `${adding ? `, ${adding} por guardar` : ''}${leaving ? `, ${leaving === 1 ? '1 sale' : `${leaving} salen`} al guardar` : ''}`;

/**
 * ECOMM-209: dibujo de una percha vista de frente, con el nivel 1 abajo. Cada columna lleva un cuadro de borde entrecortado
 * con las cajas que tiene; un nivel sin columnas es un solo cuadro. Con `onPick`, los cuadros son botones que filtran los
 * productos. ECOMM-216: `pending` suma las cajas leídas sin guardar y las marca («+2», «−1»). `compact` es la versión del carrusel y `levelControl` agrega controles a la derecha de cada nivel (el diseñador).
 */
export function ShelfDiagram({ layout, cells = [], pending = [], compact = false, counts = true, onPick, picked, releasable = true, levelControl }: {
    layout: ShelfLayout;
    cells?: readonly ShelfCellCount[];
    pending?: readonly ShelfPendingCount[];
    compact?: boolean;
    /** Sin cantidades en el diseñador de una percha nueva: todavía no tiene cajas. */
    counts?: boolean;
    onPick?: (position: ShelfPosition) => void;
    picked?: ShelfPosition | null;
    /** Si pulsar otra vez el lugar elegido lo suelta; solo cambia cómo se anuncia. */
    releasable?: boolean;
    levelControl?: (level: number) => ReactNode;
}) {
    const { rows } = shelfDiagram(layout, cells, pending);
    // Solo `span`: en el carrusel el dibujo va dentro de un botón.
    const box = 'flex min-w-0 flex-1 flex-col items-center justify-center rounded border-2 border-dashed leading-none tabular-nums';
    const tone = (pairs: number) => pairs ? 'border-primary/70 bg-primary/10 font-semibold text-foreground' : 'border-muted-foreground/50 text-muted-foreground';
    return <span className={`block ${compact ? '' : 'overflow-x-auto [scrollbar-width:thin]'}`} data-shelf-diagram>
        {/* Los montantes de la percha son los bordes laterales; cada nivel descansa sobre su tabla. */}
        <span className={`block border-x-4 border-foreground/30 ${compact ? '' : 'min-w-fit'}`}>
            {rows.map(row => <span key={row.level} className={`flex items-stretch border-b-4 border-foreground/30 ${compact ? 'gap-1 px-1.5 pb-0.5 pt-1.5' : 'gap-1.5 px-2 pb-1 pt-2'}`} data-shelf-level={row.level}>
                <span className={`flex shrink-0 items-center font-medium text-muted-foreground ${compact ? 'w-6 text-[11px]' : 'w-7 text-xs'}`}>N{row.level}</span>
                {compact && row.cells.length > COMPACT_COLUMNS
                    ? <span className={`${box} h-7 text-xs ${tone(row.cells.reduce((sum, cell) => sum + cell.pairs, 0))}`}>{boxes(row.cells.reduce((sum, cell) => sum + cell.pairs, 0))} en {row.cells.length} columnas</span>
                    : row.cells.map(cell => {
                        const where = positionText(cell);
                        const content = <>
                            {!compact && <span className="text-[10px] font-normal text-muted-foreground">{cell.column == null ? 'Nivel' : `C${cell.column}`}</span>}
                            {counts && <span className={compact ? 'text-xs' : 'text-sm'}>{cell.pairs}</span>}
                            {cell.adding > 0 && <span className="rounded-sm bg-primary px-1 py-0.5 text-[10px] font-semibold text-primary-foreground" data-cell-adding={cell.adding}>+{cell.adding}</span>}
                            {cell.leaving > 0 && <span className="rounded-sm border border-foreground/60 px-1 text-[10px] font-semibold" data-cell-leaving={cell.leaving}>−{cell.leaving}</span>}
                            {counts && cell.relocation > 0 && !compact && <RotateCcw className="size-3 text-amber-700 dark:text-amber-400" aria-hidden="true" />}
                        </>;
                        const size = compact ? 'h-7' : 'min-h-11 min-w-11 gap-1 px-1 py-1';
                        if (!onPick) return <span key={cell.column ?? 0} className={`${box} ${size} ${tone(cell.pairs)}`} data-shelf-cell={cell.pairs}>{content}</span>;
                        const active = picked?.level === cell.level && picked.column === cell.column;
                        return <button key={cell.column ?? 0} type="button" onClick={() => onPick({ level: cell.level, column: cell.column })} aria-pressed={active} data-shelf-cell={cell.pairs}
                            aria-label={`${where}: ${boxes(cell.pairs)}${pendingText(cell)}${cell.relocation ? `, ${cell.relocation} por reubicar` : ''}. ${!active ? 'Elegir este lugar' : releasable ? 'Soltar este lugar' : 'Lugar elegido'}`}
                            className={`${box} ${size} ${tone(cell.pairs)} cursor-pointer transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none aria-pressed:border-solid aria-pressed:border-primary aria-pressed:bg-primary/20`}>{content}</button>;
                    })}
                {levelControl?.(row.level)}
            </span>)}
        </span>
    </span>;
}
