import { BARCODE_MIN_HEIGHT_MM, BARCODE_MIN_WIDTH_MM } from '../shared/barcode-size';
import { isImageField, type LabelField } from '../shared/label-fields';
import { suggestedLabelSize, type LabelSize } from '../shared/sheet-layout';
import { labelGrid, type LabelGrid } from '../shared/area-box';

/**
 * ECOMM-206: geometría de las áreas del lienzo sin dependencias del navegador: mover un área por la cuadrícula sin salir
 * de ella ni pisar otra, la orientación automática de una variable en un área alta y el tope del tamaño de texto.
 */
export type AreaBounds = { fromColumn: number; toColumn: number; fromRow: number; toRow: number };
export type AreaRotation = 0 | 90 | 180 | 270;
export type MovableArea = AreaBounds & { id: string };
export type AreaKind = { kind: 'field' | 'text' | 'image'; field?: LabelField };

export function boundsOverlap(first: AreaBounds, second: AreaBounds) {
    return first.fromColumn <= second.toColumn && first.toColumn >= second.fromColumn && first.fromRow <= second.toRow && first.toRow >= second.fromRow;
}

export function sameBounds(first: AreaBounds, second: AreaBounds) {
    return first.fromColumn === second.fromColumn && first.toColumn === second.toColumn && first.fromRow === second.fromRow && first.toRow === second.toRow;
}

/** Desplaza `start` hasta `columns` y `rows` celdas; en el borde de la cuadrícula se detiene en vez de salir. */
export function shiftWithin(start: AreaBounds, columns: number, rows: number, totalColumns: number, totalRows: number): AreaBounds {
    const column = Math.max(-start.fromColumn, Math.min(totalColumns - 1 - start.toColumn, Math.trunc(columns)));
    const row = Math.max(-start.fromRow, Math.min(totalRows - 1 - start.toRow, Math.trunc(rows)));
    return { fromColumn: start.fromColumn + column, toColumn: start.toColumn + column, fromRow: start.fromRow + row, toRow: start.toRow + row };
}

/**
 * Posición del área `id` movida desde `start`. `blockedBy` es el área que ocuparía; en ese caso el área no se mueve.
 * Al arrastrar, `start` es la posición al empezar y el desplazamiento se cuenta desde la celda donde se presionó.
 */
export function moveArea<T extends MovableArea>(areas: readonly T[], id: string, start: AreaBounds, columns: number, rows: number, totalColumns: number, totalRows: number):
    { bounds: AreaBounds; blockedBy: null } | { bounds: null; blockedBy: T } {
    const bounds = shiftWithin(start, columns, rows, totalColumns, totalRows);
    const blockedBy = areas.find(area => area.id !== id && boundsOverlap(area, bounds));
    return blockedBy ? { bounds: null, blockedBy } : { bounds, blockedBy: null };
}

/** Medida física de las celdas elegidas, en las unidades de la etiqueta (descontado su margen). */
export function boundsSize(bounds: AreaBounds, widthMm: number, heightMm: number, totalColumns: number, totalRows: number, labelMargin: number) {
    const width = (bounds.toColumn - bounds.fromColumn + 1) * Math.max(0, widthMm - labelMargin * 2) / totalColumns;
    const height = (bounds.toRow - bounds.fromRow + 1) * Math.max(0, heightMm - labelMargin * 2) / totalRows;
    return { width, height };
}

/**
 * Se giran solas el código de barras y las variables de texto (también el texto fijo). Los QR, las fotos, los logos y las
 * imágenes fijas no: un QR es cuadrado y una imagen girada se vería de costado.
 */
export function rotatesWithArea(content: AreaKind) {
    if (content.kind === 'text') return true;
    if (content.kind === 'image' || !content.field) return false;
    return content.field === 'barcode' || !isImageField(content.field);
}

/** Orientación al colocar una variable: 90° si el área es más alta que ancha y la variable se gira; si no, 0°. */
export function automaticRotation(content: AreaKind, size: { width: number; height: number }): AreaRotation {
    return rotatesWithArea(content) && size.height > size.width ? 90 : 0;
}

/** El tamaño de texto queda entre 0,5 unidades y el máximo que entra en el área (`maxMm`). */
export function textSizeWithin(value: number, maxMm: number) {
    const max = Math.max(0.5, maxMm);
    return Math.max(0.5, Math.min(max, Number.isFinite(value) ? value : 0.5));
}

/**
 * ECOMM-217: celdas que necesita un código de barras para que lo lea una pistola 1D en la hoja sugerida. Parte de las
 * elegidas y crece lo justo, sin salir de la cuadrícula ni pisar otra área. `null` si no hay espacio libre para crecer.
 */
/**
 * ECOMM-236: `cell` es la medida de una celda cuando no se reparte la etiqueta entre `totalColumns` × `totalRows` (celdas
 * de medida fija). Sin ella se calcula como antes.
 */
export function readableBarcodeBounds(area: AreaBounds & { rotation: AreaRotation; marginMm: number; paddingMm: number }, others: readonly AreaBounds[], label: LabelSize, totalColumns: number, totalRows: number, labelMargin: number, cell?: { widthMm: number; heightMm: number }): AreaBounds | null {
    const printed = suggestedLabelSize(label);
    const sideways = area.rotation === 90 || area.rotation === 270;
    const [width, height] = sideways ? [BARCODE_MIN_HEIGHT_MM, BARCODE_MIN_WIDTH_MM] : [BARCODE_MIN_WIDTH_MM, BARCODE_MIN_HEIGHT_MM];
    const inset = (area.marginMm + area.paddingMm) * 2;
    const cells = (size: number, printedSize: number, labelSize: number, cellSize: number) => Math.ceil((size / printedSize * labelSize + inset) / cellSize - 1e-6);
    const columns = Math.max(area.toColumn - area.fromColumn + 1, cells(width, printed.widthMm, label.widthMm, cell?.widthMm ?? (label.widthMm - labelMargin * 2) / totalColumns));
    const rows = Math.max(area.toRow - area.fromRow + 1, cells(height, printed.heightMm, label.heightMm, cell?.heightMm ?? (label.heightMm - labelMargin * 2) / totalRows));
    let best: { bounds: AreaBounds; shift: number } | null = null;
    for (let fromColumn = Math.max(0, area.toColumn - columns + 1); fromColumn <= Math.min(area.fromColumn, totalColumns - columns); fromColumn++) {
        for (let fromRow = Math.max(0, area.toRow - rows + 1); fromRow <= Math.min(area.fromRow, totalRows - rows); fromRow++) {
            const bounds = { fromColumn, toColumn: fromColumn + columns - 1, fromRow, toRow: fromRow + rows - 1 };
            const shift = area.fromColumn - fromColumn + area.fromRow - fromRow;
            if ((!best || shift < best.shift) && !others.some(other => boundsOverlap(other, bounds))) best = { bounds, shift };
        }
    }
    return best?.bounds ?? null;
}

/** ECOMM-236: tamaños usuales de etiqueta, en unidades (ancho × alto). */
export const LABEL_SIZE_PRESETS = [
    { key: 'S', widthMm: 40, heightMm: 25 },
    { key: 'M', widthMm: 50, heightMm: 30 },
    { key: 'L', widthMm: 70, heightMm: 40 },
    { key: 'XL', widthMm: 100, heightMm: 50 },
    { key: 'XXL', widthMm: 100, heightMm: 70 },
] as const;
/** Más celdas que esto vuelven lento el lienzo (cada celda es un botón): se pide una densidad más gruesa. */
export const MAX_GRID_CELLS = 2600;
export const LABEL_WIDTH_RANGE = { min: 20, max: 200 } as const;
export const LABEL_HEIGHT_RANGE = { min: 15, max: 287 } as const;
export const DENSITY_NAMES: Record<number, string> = { 1: 'Normal', 2: 'Fina', 3: 'Muy fina', 4: 'Máxima' };

/** Medida con hasta dos decimales y coma decimal. */
export function unitsText(value: number) {
    return (Math.round(value * 100) / 100).toLocaleString('es-EC', { maximumFractionDigits: 2 });
}

/**
 * ECOMM-236: cuadrícula de la etiqueta con otra medida. La celda no cambia: cambia cuántas entran. `error` dice por qué no
 * se puede (fuera de rango, demasiadas celdas o áreas que quedarían fuera) y `grid` es la cuadrícula si se puede.
 */
export function resizedGrid(areas: readonly AreaBounds[], next: { widthMm: number; heightMm: number; labelMargin: number }, cell: { gridDensity: number; cellWidthMm: number; cellHeightMm: number }):
    { error: string; grid: null } | { error: null; grid: LabelGrid } {
    const { widthMm, heightMm } = next;
    if (![widthMm, heightMm].every(Number.isFinite) || widthMm < LABEL_WIDTH_RANGE.min || widthMm > LABEL_WIDTH_RANGE.max || heightMm < LABEL_HEIGHT_RANGE.min || heightMm > LABEL_HEIGHT_RANGE.max) {
        return { error: `La etiqueta mide entre ${LABEL_WIDTH_RANGE.min} × ${LABEL_HEIGHT_RANGE.min} y ${LABEL_WIDTH_RANGE.max} × ${LABEL_HEIGHT_RANGE.max} unidades.`, grid: null };
    }
    const grid = labelGrid(widthMm, heightMm, { ...cell, labelMargin: next.labelMargin });
    if (grid.columns * grid.rows > MAX_GRID_CELLS) {
        return { error: `Con la densidad ${DENSITY_NAMES[grid.density]}, esta medida tendría ${grid.columns * grid.rows} celdas. Elige una densidad más gruesa para una etiqueta de este tamaño.`, grid: null };
    }
    const usedColumns = Math.max(0, ...areas.map(area => area.toColumn + 1));
    const usedRows = Math.max(0, ...areas.map(area => area.toRow + 1));
    if (usedColumns > grid.columns || usedRows > grid.rows) {
        const minimumWidth = Math.ceil((usedColumns * grid.cellWidthMm + grid.labelMargin * 2) * 10) / 10;
        const minimumHeight = Math.ceil((usedRows * grid.cellHeightMm + grid.labelMargin * 2) * 10) / 10;
        return { error: `Las áreas ocupan hasta ${unitsText(minimumWidth)} × ${unitsText(minimumHeight)} unidades con este margen. Muévelas o achícalas para reducir la etiqueta.`, grid: null };
    }
    return { error: null, grid };
}
