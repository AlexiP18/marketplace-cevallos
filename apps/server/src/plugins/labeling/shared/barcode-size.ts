import { areaContentBox, type AreaGrid } from './area-box';

/**
 * ECOMM-208: tamaño mínimo del código de barras de la caja para que lo lea una pistola 1D. El código de una caja (SBC y
 * 12 cifras, Code128) ocupa 145 módulos más 10 de zona muda a cada lado: 165 módulos. La imagen guarda 4,125 de ancho
 * por 1 de alto con el SKU debajo. Con barras de al menos 0,2 mm hace falta un ancho de 33 mm, y así queda de 8 mm de alto.
 */
export const BARCODE_MIN_MODULE_MM = 0.2;
export const BOX_BARCODE_MODULES = 165;
export const BOX_BARCODE_ASPECT = 495 / 120;
export const BARCODE_MIN_WIDTH_MM = Math.ceil(BOX_BARCODE_MODULES * BARCODE_MIN_MODULE_MM);
export const BARCODE_MIN_HEIGHT_MM = Math.ceil(BARCODE_MIN_WIDTH_MM / BOX_BARCODE_ASPECT);

const PX_PER_UNIT = 4;
type BarcodeObject = { width?: unknown; height?: unknown; scaleX?: unknown; scaleY?: unknown; data?: { field?: unknown; grid?: AreaGrid; marginMm?: number; paddingMm?: number; rotation?: number; contentScale?: number } };

const number = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

/**
 * Medida de cada código de barras del diseño, en unidades de la plantilla: lo que mide a lo largo de las barras y de
 * alto, ya ajustado a la proporción de la imagen, y el ancho de su barra más fina. Un objeto sin medidas no se mide.
 */
export function barcodeSizes(design: { objects?: unknown; gridDensity?: unknown; labelMargin?: unknown }, widthMm: number, heightMm: number) {
    const objects = Array.isArray(design.objects) ? design.objects as BarcodeObject[] : [];
    const density = number(design.gridDensity, 1);
    const labelMargin = number(design.labelMargin, 0);
    return objects.filter(object => object?.data?.field === 'barcode').flatMap(object => {
        const data = object.data!;
        const box = data.grid
            ? areaContentBox(widthMm * PX_PER_UNIT, heightMm * PX_PER_UNIT, data.grid, data.paddingMm === undefined ? 0 : data.marginMm ?? 0, data.paddingMm ?? data.marginMm ?? 0, density, labelMargin)
            : typeof object.width === 'number' && typeof object.height === 'number' ? { width: object.width * number(object.scaleX, 1), height: object.height * number(object.scaleY, 1) } : null;
        if (!box) return [];
        const rotation = ((number(data.rotation, 0) % 360) + 360) % 360;
        const sideways = rotation === 90 || rotation === 270;
        const along = (sideways ? box.height : box.width) / PX_PER_UNIT;
        const across = (sideways ? box.width : box.height) / PX_PER_UNIT;
        const scale = Math.max(0.25, Math.min(1, number(data.contentScale, 100) / 100));
        const width = Math.min(along, across * BOX_BARCODE_ASPECT) * scale;
        return [{ along, across, width, height: width / BOX_BARCODE_ASPECT, moduleMm: width / BOX_BARCODE_MODULES, sideways }];
    });
}

const mm = (value: number, digits = 1) => new Intl.NumberFormat('es-EC', { maximumFractionDigits: digits }).format(value);

/** Mensaje si algún código de barras queda más chico de lo que lee una pistola 1D; `null` si todos sirven. */
export function barcodeSizeError(design: { objects?: unknown; gridDensity?: unknown; labelMargin?: unknown }, widthMm: number, heightMm: number): string | null {
    const small = barcodeSizes(design, widthMm, heightMm).find(size => size.moduleMm < BARCODE_MIN_MODULE_MM - 1e-9);
    if (!small) return null;
    return `El código de barras queda muy chico para una pistola 1D: mide ${mm(small.width)} × ${mm(small.height)} mm y su barra más fina, ${mm(small.moduleMm, 2)} mm. `
        + `Agranda su área a ${BARCODE_MIN_WIDTH_MM} mm ${small.sideways ? 'de alto' : 'de ancho'} (a lo largo de las barras) y ${BARCODE_MIN_HEIGHT_MM} mm ${small.sideways ? 'de ancho' : 'de alto'} como mínimo, sin contar el padding, y deja el tamaño del contenido en 100 %.`;
}
