import { areaContentBox, type AreaGrid } from './area-box';
import { labelSheetMetrics, MAX_SHEET_COUNT, recommendedSheetGrid, suggestedLabelSize, usableSheet, type LabelSheetLayout, type LabelSize, type SheetLimits } from './sheet-layout';

/**
 * ECOMM-208: tamaño mínimo del código de barras de la caja para que lo lea una pistola 1D. El código de una caja (SBC y
 * 12 cifras, Code128) ocupa 145 módulos más 10 de zona muda a cada lado: 165 módulos. Con barras de al menos 0,2 mm hace
 * falta un ancho de 33 mm.
 *
 * ECOMM-217: el alto ya no sigue una proporción fija. La imagen mide 495 px de ancho; en un área angosta las barras se
 * acortan para aprovechar el largo, sin bajar de 5 mm ni del 15 % del largo del símbolo, el mínimo habitual de Code128
 * para lectura a mano. El SKU ocupa hasta 22 px debajo.
 */
export const BARCODE_MIN_MODULE_MM = 0.2;
export const BOX_BARCODE_MODULES = 165;
const SYMBOL_MODULES = 145;
const IMAGE_WIDTH = 495;
export const CAPTION_HEIGHT = 22;
const CAPTION = CAPTION_HEIGHT / IMAGE_WIDTH;
/** Ancho por alto de la imagen con las barras completas, y la más angosta que se dibuja. */
export const BOX_BARCODE_ASPECT = IMAGE_WIDTH / (102 + CAPTION_HEIGHT);
export const BARCODE_MAX_ASPECT = 1 / (0.15 * SYMBOL_MODULES / BOX_BARCODE_MODULES + CAPTION);
export const BARCODE_MIN_BAR_HEIGHT_MM = 5;
export const BARCODE_MIN_WIDTH_MM = Math.ceil(BOX_BARCODE_MODULES * BARCODE_MIN_MODULE_MM);
export const BARCODE_MIN_HEIGHT_MM = Math.ceil((BARCODE_MIN_BAR_HEIGHT_MM + BARCODE_MIN_WIDTH_MM * CAPTION) * 10) / 10;

const PX_PER_UNIT = 4;
const EPSILON = 1e-6;
type Design = { objects?: unknown; gridDensity?: unknown; labelMargin?: unknown };
type BarcodeObject = { width?: unknown; height?: unknown; scaleX?: unknown; scaleY?: unknown; data?: { field?: unknown; grid?: AreaGrid; marginMm?: number; paddingMm?: number; rotation?: number; contentScale?: number } };
/** Parte de la etiqueta (0 a 1) que ocupa el contenido de un área del código de barras. */
export type BarcodeArea = { widthShare: number; heightShare: number; sideways: boolean; contentScale: number };

const number = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

/**
 * Medida del código dentro de un área de `along` × `across` mm (a lo largo de las barras y de alto). Llena el largo que su
 * alto admite. `contentScale` lo achica, pero nunca por debajo del mínimo legible si el área lo admite.
 */
export function barcodeFit(along: number, across: number, contentScale = 100) {
    const shape = Math.min(along, across * BARCODE_MAX_ASPECT);
    const readable = shape >= BARCODE_MIN_WIDTH_MM - EPSILON && across >= BARCODE_MIN_HEIGHT_MM - EPSILON;
    const full = readable ? Math.max(BARCODE_MIN_WIDTH_MM, Math.min(shape, (across - BARCODE_MIN_BAR_HEIGHT_MM) / CAPTION)) : shape;
    const scaled = full * Math.max(0.25, Math.min(1, contentScale / 100));
    const width = readable ? Math.max(BARCODE_MIN_WIDTH_MM, scaled) : scaled;
    const height = Math.min(across, width / BOX_BARCODE_ASPECT);
    return { width, height, aspect: width / height, moduleMm: width / BOX_BARCODE_MODULES, readable, /** Menor «Tamaño del contenido» con efecto. */ minScale: readable ? Math.ceil(BARCODE_MIN_WIDTH_MM / full * 100) : 100 };
}

/** Áreas del código de barras de un diseño. Un objeto sin medidas no se mide. */
export function barcodeAreas(design: Design, label: LabelSize): BarcodeArea[] {
    const objects = Array.isArray(design.objects) ? design.objects as BarcodeObject[] : [];
    const canvasWidth = label.widthMm * PX_PER_UNIT;
    const canvasHeight = label.heightMm * PX_PER_UNIT;
    return objects.filter(object => object?.data?.field === 'barcode').flatMap(object => {
        const data = object.data!;
        const box = data.grid
            ? areaContentBox(canvasWidth, canvasHeight, data.grid, data.paddingMm === undefined ? 0 : data.marginMm ?? 0, data.paddingMm ?? data.marginMm ?? 0, number(design.gridDensity, 1), number(design.labelMargin, 0))
            : typeof object.width === 'number' && typeof object.height === 'number' ? { width: object.width * number(object.scaleX, 1), height: object.height * number(object.scaleY, 1) } : null;
        if (!box) return [];
        const rotation = ((number(data.rotation, 0) % 360) + 360) % 360;
        return [{ widthShare: box.width / canvasWidth, heightShare: box.height / canvasHeight, sideways: rotation === 90 || rotation === 270, contentScale: number(data.contentScale, 100) }];
    });
}

/** Medida de un área en una etiqueta impresa de `printed` mm, y el código que entra en ella. */
export function barcodeInLabel(area: BarcodeArea, printed: LabelSize) {
    const width = area.widthShare * printed.widthMm;
    const height = area.heightShare * printed.heightMm;
    const along = area.sideways ? height : width;
    const across = area.sideways ? width : height;
    return { ...barcodeFit(along, across, area.contentScale), along, across, sideways: area.sideways };
}

/** Códigos de barras del diseño impresos a `printed`; sin ella, en la hoja sugerida. */
export function barcodeSizes(design: Design, label: LabelSize, printed: LabelSize = suggestedLabelSize(label)) {
    return barcodeAreas(design, label).map(area => barcodeInLabel(area, printed));
}

/**
 * Etiqueta más chica con todos sus códigos legibles. El ancho y el alto son independientes: uno da el largo de las barras
 * y el otro su alto, según el giro. Cero si el diseño no tiene código de barras.
 */
export function minimumLabelSize(design: Design, label: LabelSize): LabelSize {
    return barcodeAreas(design, label).reduce((minimum, area) => ({
        widthMm: Math.max(minimum.widthMm, (area.sideways ? BARCODE_MIN_HEIGHT_MM : BARCODE_MIN_WIDTH_MM) / area.widthShare),
        heightMm: Math.max(minimum.heightMm, (area.sideways ? BARCODE_MIN_WIDTH_MM : BARCODE_MIN_HEIGHT_MM) / area.heightShare),
    }), { widthMm: 0, heightMm: 0 });
}

/** Columnas y filas que admite la hoja sin volver ilegible el código. Cero si no entra ni una. */
export function barcodeSheetLimits(minimum: LabelSize, layout: LabelSheetLayout): SheetLimits {
    const sheet = usableSheet(layout);
    const fits = (usable: number, size: number) => size > 0 ? Math.min(MAX_SHEET_COUNT, Math.floor(usable / size + EPSILON)) : MAX_SHEET_COUNT;
    return { maxColumns: fits(sheet.widthMm, minimum.widthMm), maxRows: fits(sheet.heightMm, minimum.heightMm) };
}

const mm = (value: number, digits = 1) => new Intl.NumberFormat('es-EC', { maximumFractionDigits: digits }).format(value);
/** Hacia arriba: una etiqueta de la medida que dice el mensaje siempre alcanza. */
const atLeast = (value: number) => mm(Math.ceil(value * 10 - EPSILON) / 10);
export const sizeText = (size: { width: number; height: number }) => `${mm(size.width)} × ${mm(size.height)} mm`;
export const labelSizeText = (size: LabelSize) => `${atLeast(size.widthMm)} × ${atLeast(size.heightMm)} mm`;

/** Parte de la etiqueta que el área ocupa y la que necesita en la hoja sugerida, en %. */
export function barcodeShares(area: BarcodeArea, label: LabelSize) {
    const printed = suggestedLabelSize(label);
    const percent = (value: number) => Math.round(value * 100);
    const needed = (size: number, total: number) => Math.ceil(size / total * 100 - EPSILON);
    const [width, height] = area.sideways ? [BARCODE_MIN_HEIGHT_MM, BARCODE_MIN_WIDTH_MM] : [BARCODE_MIN_WIDTH_MM, BARCODE_MIN_HEIGHT_MM];
    return { width: percent(area.widthShare), height: percent(area.heightShare), minWidth: needed(width, printed.widthMm), minHeight: needed(height, printed.heightMm), columns: printed.columns, rows: printed.rows };
}

/**
 * Mensaje si algún código de barras ocupa menos de la etiqueta de lo que necesita en la hoja sugerida; `null` si todos
 * sirven. Se mide en proporción: la misma plantilla en otras unidades da el mismo resultado.
 */
export function barcodeSizeError(design: Design, label: LabelSize): string | null {
    const printed = suggestedLabelSize(label);
    const small = barcodeAreas(design, label).find(area => !barcodeInLabel(area, printed).readable);
    if (!small) return null;
    const share = barcodeShares(small, label);
    return `El código de barras queda muy chico para una pistola 1D: su área ocupa el ${share.width} % del ancho y el ${share.height} % del alto de la etiqueta. `
        + `Necesita al menos el ${share.minWidth} % del ancho y el ${share.minHeight} % del alto, sin contar el margen ni el padding.`;
}

/** Mensaje si en esta hoja algún código de barras queda ilegible; `null` si todos se leen. */
export function barcodeSheetError(design: Design, label: LabelSize, layout: LabelSheetLayout): string | null {
    const minimum = minimumLabelSize(design, label);
    const { maxColumns, maxRows } = barcodeSheetLimits(minimum, layout);
    if (maxColumns < 1 || maxRows < 1) return `El código de barras no se puede leer en esta hoja: cada etiqueta debería medir al menos ${labelSizeText(minimum)}. Reduce los márgenes, usa una hoja más grande o agranda el área del código en la plantilla.`;
    if (layout.columns <= maxColumns && layout.rows <= maxRows) return null;
    return `Con ${layout.columns} × ${layout.rows} etiquetas por hoja, una pistola 1D no lee el código de barras. Esta hoja admite hasta ${maxColumns} ${maxColumns === 1 ? 'columna' : 'columnas'} y ${maxRows} ${maxRows === 1 ? 'fila' : 'filas'}: cada etiqueta debe medir al menos ${labelSizeText(minimum)}.`;
}

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * ECOMM-217: la hoja con sus columnas y filas dentro de lo que deja legible el código. Las automáticas se recalculan; una
 * escrita a mano que se pasa baja al tope y `notice` lo dice. Con un valor a medio escribir devuelve la hoja sin tocar.
 */
export function fitSheet(label: LabelSize, minimum: LabelSize, layout: LabelSheetLayout, automatic: { columns: boolean; rows: boolean }): { layout: LabelSheetLayout; notice: string } {
    try {
        const limits = barcodeSheetLimits(minimum, layout);
        const maxColumns = Math.max(1, limits.maxColumns);
        const maxRows = Math.max(1, limits.maxRows);
        const columns = automatic.columns ? recommendedSheetGrid(label, layout, limits).columns : Math.min(layout.columns, maxColumns);
        const rows = automatic.rows ? Math.min(maxRows, labelSheetMetrics(label, { ...layout, columns, rows: 1 }).automaticRows) : Math.min(layout.rows, maxRows);
        const lowered = [
            !automatic.columns && columns < layout.columns && counted(columns, 'columna', 'columnas'),
            !automatic.rows && rows < layout.rows && counted(rows, 'fila', 'filas'),
        ].filter(Boolean);
        return { layout: { ...layout, columns, rows }, notice: lowered.length ? `Se ajustó a ${lowered.join(' y ')}: con más, una pistola 1D no lee el código de barras.` : '' };
    } catch { return { layout, notice: '' }; }
}
