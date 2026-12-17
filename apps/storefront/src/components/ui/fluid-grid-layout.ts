/** ECOMM-244: reglas de la galería que se expande (`fluid-expanding-grid.tsx`). Puro, probado en tests/site. */
export type FluidGridLayout = {row1: string[]; row2: string[]};

/** Hasta tres fotos: dos arriba y la tercera sola abajo. Con una o dos, cada una ocupa su fila. */
export function initialLayout(ids: readonly string[]): FluidGridLayout {
    if (ids.length <= 2) return {row1: ids.slice(0, 1), row2: ids.slice(1, 2)};
    return {row1: ids.slice(0, 2), row2: ids.slice(2, 3)};
}

/**
 * Amplía una foto a todo el ancho de su fila: su vecina baja (o sube) a la otra fila, que queda con dos. Una foto que ya
 * ocupa sola su fila no cambia nada.
 */
export function expandLayout(layout: FluidGridLayout, id: string): FluidGridLayout {
    const inRow1 = layout.row1.includes(id);
    const row = inRow1 ? layout.row1 : layout.row2;
    if (!row.includes(id) || row.length === 1) return layout;
    const neighbor = row.find(item => item !== id)!;
    const other = inRow1 ? layout.row2 : layout.row1;
    const moved = [neighbor, ...other.filter(item => item !== neighbor)].slice(0, 2);
    return inRow1 ? {row1: [id], row2: moved} : {row1: moved, row2: [id]};
}

/** Fila y columna de una foto en la cuadrícula de dos columnas. */
export function placement(layout: FluidGridLayout, id: string) {
    const inRow1 = layout.row1.includes(id);
    const row = inRow1 ? layout.row1 : layout.row2;
    const alone = row.length === 1;
    return {gridRow: inRow1 ? 1 : 2, gridColumn: alone ? '1 / span 2' : row.indexOf(id) === 0 ? '1' : '2', expanded: alone};
}
