import { BARCODE_MIN_HEIGHT_MM, BARCODE_MIN_WIDTH_MM } from '../shared/barcode-size';
import { isImageField, type LabelField } from '../shared/label-fields';
import { suggestedLabelSize, type LabelSize } from '../shared/sheet-layout';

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
export function readableBarcodeBounds(area: AreaBounds & { rotation: AreaRotation; marginMm: number; paddingMm: number }, others: readonly AreaBounds[], label: LabelSize, totalColumns: number, totalRows: number, labelMargin: number): AreaBounds | null {
    const printed = suggestedLabelSize(label);
    const sideways = area.rotation === 90 || area.rotation === 270;
    const [width, height] = sideways ? [BARCODE_MIN_HEIGHT_MM, BARCODE_MIN_WIDTH_MM] : [BARCODE_MIN_WIDTH_MM, BARCODE_MIN_HEIGHT_MM];
    const inset = (area.marginMm + area.paddingMm) * 2;
    const cells = (size: number, printedSize: number, labelSize: number, total: number) => Math.ceil((size / printedSize * labelSize + inset) / ((labelSize - labelMargin * 2) / total) - 1e-6);
    const columns = Math.max(area.toColumn - area.fromColumn + 1, cells(width, printed.widthMm, label.widthMm, totalColumns));
    const rows = Math.max(area.toRow - area.fromRow + 1, cells(height, printed.heightMm, label.heightMm, totalRows));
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
