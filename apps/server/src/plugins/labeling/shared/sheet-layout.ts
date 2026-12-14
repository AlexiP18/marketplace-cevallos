/**
 * Hoja de etiquetas: cuántas entran y cuánto mide cada una. ECOMM-217 lo separó de label-renderer, que carga fabric, para
 * medir con él el código de barras en el servidor y en el editor. Puro. La plantilla usa unidades relativas: solo la hoja
 * da milímetros.
 */
export type LabelSize = { widthMm: number; heightMm: number };
export type LabelSheetLayout = {
    paper: 'a4' | 'a3' | 'letter' | 'legal';
    columns: number;
    rows: number;
    marginTopMm: number;
    marginRightMm: number;
    marginBottomMm: number;
    marginLeftMm: number;
};

export type LabelSheetMetrics = {
    pageWidthMm: number;
    pageHeightMm: number;
    usableWidthMm: number;
    usableHeightMm: number;
    automaticRows: number;
    labelWidthMm: number;
    labelHeightMm: number;
};

/** ECOMM-217: tope de columnas y filas de una hoja. */
export type SheetLimits = { maxColumns: number; maxRows: number };
export const MAX_SHEET_COUNT = 20;
const NO_LIMITS: SheetLimits = { maxColumns: MAX_SHEET_COUNT, maxRows: MAX_SHEET_COUNT };

/** Hoja con la que se abre la vista previa, antes de calcular sus columnas y filas. */
export const INITIAL_SHEET_LAYOUT: LabelSheetLayout = { paper: 'a4', columns: 2, rows: 5, marginTopMm: 0, marginRightMm: 0, marginBottomMm: 0, marginLeftMm: 0 };

const paperDimensions: Record<LabelSheetLayout['paper'], { width: number; height: number }> = {
    a4: { width: 210, height: 297 },
    a3: { width: 297, height: 420 },
    letter: { width: 215.9, height: 279.4 },
    legal: { width: 215.9, height: 355.6 },
};

/** Ancho y alto de la hoja sin sus márgenes. */
export function usableSheet(layout: LabelSheetLayout) {
    if ([layout.marginTopMm, layout.marginRightMm, layout.marginBottomMm, layout.marginLeftMm].some(value => !Number.isFinite(value) || value < 0 || value > 100)) {
        throw new Error('Cada margen debe estar entre 0 y 100 mm.');
    }
    const page = paperDimensions[layout.paper];
    const widthMm = page.width - layout.marginLeftMm - layout.marginRightMm;
    const heightMm = page.height - layout.marginTopMm - layout.marginBottomMm;
    if (widthMm <= 0 || heightMm <= 0) throw new Error('Los márgenes no dejan espacio para las etiquetas.');
    return { page, widthMm, heightMm };
}

function labelRatio(draft: LabelSize) {
    const ratio = draft.widthMm / draft.heightMm;
    if (!Number.isFinite(ratio) || ratio <= 0) throw new Error('El tamaño de la etiqueta no es válido.');
    return ratio;
}

export function labelSheetMetrics(draft: LabelSize, layout: LabelSheetLayout): LabelSheetMetrics {
    if (![layout.columns, layout.rows].every(value => Number.isInteger(value) && value >= 1 && value <= MAX_SHEET_COUNT)) {
        throw new Error('Indica entre 1 y 20 columnas y filas.');
    }
    const { page, widthMm: usableWidthMm, heightMm: usableHeightMm } = usableSheet(layout);
    const ratio = labelRatio(draft);
    const cellWidth = usableWidthMm / layout.columns;
    return {
        pageWidthMm: page.width,
        pageHeightMm: page.height,
        usableWidthMm,
        usableHeightMm,
        automaticRows: Math.max(1, Math.min(MAX_SHEET_COUNT, Math.round(usableHeightMm / (cellWidth / ratio)))),
        labelWidthMm: cellWidth,
        labelHeightMm: usableHeightMm / layout.rows,
    };
}

/** Columnas y filas que más se acercan a la proporción del lienzo, con unas 10 etiquetas por hoja y sin pasar de `limits`. */
export function recommendedSheetGrid(draft: LabelSize, layout: LabelSheetLayout, limits: SheetLimits = NO_LIMITS) {
    const { widthMm: width, heightMm: height } = usableSheet(layout);
    const ratio = labelRatio(draft);
    let best = { columns: 1, rows: 1, score: Infinity };
    for (let columns = 1; columns <= Math.max(1, Math.min(10, limits.maxColumns)); columns++) {
        for (let rows = 1; rows <= Math.max(1, Math.min(MAX_SHEET_COUNT, limits.maxRows)); rows++) {
            const cellRatio = (width / columns) / (height / rows);
            const score = Math.abs(Math.log(cellRatio / ratio)) + Math.abs(columns * rows - 10) * 0.02;
            if (score < best.score) best = { columns, rows, score };
        }
    }
    return { columns: best.columns, rows: best.rows };
}

/**
 * ECOMM-217: medida de la etiqueta en la hoja sugerida (A4 sin márgenes, unas 10 por hoja). Es la referencia del lienzo:
 * depende de la proporción de la plantilla, no de sus unidades.
 */
export function suggestedLabelSize(draft: LabelSize): LabelSize & { columns: number; rows: number } {
    const grid = recommendedSheetGrid(draft, INITIAL_SHEET_LAYOUT);
    const metrics = labelSheetMetrics(draft, { ...INITIAL_SHEET_LAYOUT, ...grid });
    return { ...grid, widthMm: metrics.labelWidthMm, heightMm: metrics.labelHeightMm };
}
