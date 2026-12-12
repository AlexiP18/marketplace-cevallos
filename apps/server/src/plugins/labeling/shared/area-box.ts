/**
 * Caja de contenido de un área del lienzo, en píxeles del lienzo (4 por unidad de la plantilla). Puro: lo usan el
 * renderizador, el servidor y el editor (ECOMM-208 lo separó de label-renderer para medir el código de barras sin fabric).
 */
export type AreaGrid = { fromColumn: number; toColumn: number; fromRow: number; toRow: number };

export function areaContentBox(canvasWidth: number, canvasHeight: number, grid: AreaGrid, marginMm: number, paddingMm: number, density = 1, labelMargin = 0) {
    const inset = labelMargin * 4;
    const cellWidth = (canvasWidth - inset * 2) / (12 * density);
    const cellHeight = (canvasHeight - inset * 2) / (8 * density);
    const outerLeft = inset + grid.fromColumn * cellWidth;
    const outerTop = inset + grid.fromRow * cellHeight;
    const outerWidth = (grid.toColumn - grid.fromColumn + 1) * cellWidth;
    const outerHeight = (grid.toRow - grid.fromRow + 1) * cellHeight;
    const margin = Math.min(Math.max(0, marginMm * 4), Math.max(0, (outerWidth - 1) / 2), Math.max(0, (outerHeight - 1) / 2));
    const borderWidth = outerWidth - margin * 2;
    const borderHeight = outerHeight - margin * 2;
    const padding = Math.min(Math.max(0, paddingMm * 4), Math.max(0, (borderWidth - 1) / 2), Math.max(0, (borderHeight - 1) / 2));
    return {
        borderLeft: outerLeft + margin, borderTop: outerTop + margin, borderWidth, borderHeight,
        left: outerLeft + margin + padding, top: outerTop + margin + padding,
        width: Math.max(1, borderWidth - padding * 2), height: Math.max(1, borderHeight - padding * 2),
    };
}

