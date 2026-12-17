/**
 * Caja de contenido de un área del lienzo, en píxeles del lienzo (4 por unidad de la plantilla). Puro: lo usan el
 * renderizador, el servidor y el editor (ECOMM-208 lo separó de label-renderer para medir el código de barras sin fabric).
 */
export type AreaGrid = { fromColumn: number; toColumn: number; fromRow: number; toRow: number };

const PX_PER_UNIT = 4;
const EPSILON = 1e-6;
/** Cuadrícula de las plantillas anteriores a ECOMM-236: 12 × 8 celdas por densidad, estiradas a la etiqueta. */
export const LEGACY_COLUMNS = 12;
export const LEGACY_ROWS = 8;
/** ECOMM-236: medida de una celda en densidad normal, en unidades de la etiqueta. */
export const DEFAULT_CELL_MM = 5;
export const GRID_DENSITIES = [1, 2, 3, 4] as const;

/** Lo que el diseño guarda de la cuadrícula. `cellWidthMm` y `cellHeightMm` son la celda en densidad normal. */
export type GridSettings = { gridDensity?: unknown; labelMargin?: unknown; cellWidthMm?: unknown; cellHeightMm?: unknown };

/** Cuadrícula de una etiqueta: celdas de medida fija, centradas dentro del margen. */
export type LabelGrid = {
    density: number;
    labelMargin: number;
    columns: number;
    rows: number;
    /** Celda en densidad normal: es la medida que se guarda en el diseño. */
    baseWidthMm: number;
    baseHeightMm: number;
    cellWidthMm: number;
    cellHeightMm: number;
    leftMm: number;
    topMm: number;
};

const positive = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null);

export function gridDensityOf(value: unknown) {
    return (GRID_DENSITIES as readonly unknown[]).includes(value) ? value as number : 1;
}

/** El margen de la etiqueta deja al menos una unidad de contenido. */
export function labelMarginWithin(value: unknown, widthMm: number, heightMm: number) {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(value, Math.min(widthMm, heightMm) / 2 - 0.5)) : 0;
}

/**
 * ECOMM-236: la celda mide siempre lo mismo y el ancho y el alto deciden cuántas entran: agrandar la etiqueta agrega
 * celdas en vez de estirarlas. Lo que sobra (menos de una celda) queda repartido a los dos lados. Un diseño sin medida de
 * celda (anterior a ECOMM-236) usa la de su cuadrícula de 12 × 8, así se dibuja igual que antes.
 */
export function labelGrid(widthMm: number, heightMm: number, settings: GridSettings = {}): LabelGrid {
    const density = gridDensityOf(settings.gridDensity);
    const labelMargin = labelMarginWithin(settings.labelMargin, widthMm, heightMm);
    const innerWidth = Math.max(0, widthMm - labelMargin * 2);
    const innerHeight = Math.max(0, heightMm - labelMargin * 2);
    const baseWidthMm = positive(settings.cellWidthMm) ?? (innerWidth / LEGACY_COLUMNS || DEFAULT_CELL_MM);
    const baseHeightMm = positive(settings.cellHeightMm) ?? (innerHeight / LEGACY_ROWS || DEFAULT_CELL_MM);
    const cellWidthMm = baseWidthMm / density;
    const cellHeightMm = baseHeightMm / density;
    const columns = Math.max(1, Math.floor(innerWidth / cellWidthMm + EPSILON));
    const rows = Math.max(1, Math.floor(innerHeight / cellHeightMm + EPSILON));
    return {
        density, labelMargin, columns, rows, baseWidthMm, baseHeightMm, cellWidthMm, cellHeightMm,
        leftMm: labelMargin + Math.max(0, innerWidth - columns * cellWidthMm) / 2,
        topMm: labelMargin + Math.max(0, innerHeight - rows * cellHeightMm) / 2,
    };
}

/** Medida física de unas celdas, en unidades de la etiqueta. */
export function cellsSize(grid: AreaGrid, layout: Pick<LabelGrid, 'cellWidthMm' | 'cellHeightMm'>) {
    return {
        width: (grid.toColumn - grid.fromColumn + 1) * layout.cellWidthMm,
        height: (grid.toRow - grid.fromRow + 1) * layout.cellHeightMm,
    };
}

export function areaContentBox(grid: AreaGrid, marginMm: number, paddingMm: number, layout: LabelGrid) {
    const cellWidth = layout.cellWidthMm * PX_PER_UNIT;
    const cellHeight = layout.cellHeightMm * PX_PER_UNIT;
    const outerLeft = layout.leftMm * PX_PER_UNIT + grid.fromColumn * cellWidth;
    const outerTop = layout.topMm * PX_PER_UNIT + grid.fromRow * cellHeight;
    const outerWidth = (grid.toColumn - grid.fromColumn + 1) * cellWidth;
    const outerHeight = (grid.toRow - grid.fromRow + 1) * cellHeight;
    const margin = Math.min(Math.max(0, marginMm * PX_PER_UNIT), Math.max(0, (outerWidth - 1) / 2), Math.max(0, (outerHeight - 1) / 2));
    const borderWidth = outerWidth - margin * 2;
    const borderHeight = outerHeight - margin * 2;
    const padding = Math.min(Math.max(0, paddingMm * PX_PER_UNIT), Math.max(0, (borderWidth - 1) / 2), Math.max(0, (borderHeight - 1) / 2));
    return {
        outerWidth, outerHeight,
        borderLeft: outerLeft + margin, borderTop: outerTop + margin, borderWidth, borderHeight,
        left: outerLeft + margin + padding, top: outerTop + margin + padding,
        width: Math.max(1, borderWidth - padding * 2), height: Math.max(1, borderHeight - padding * 2),
    };
}
