/**
 * ECOMM-187: reglas de la ficha del producto que comparten el servidor y el dashboard: datos obligatorios, límite de
 * fotos y combinaciones de color repetidas. Módulo puro: no accede a la base de datos ni al navegador.
 */

/** Fotos (recursos) que admite un producto. */
export const MAX_PRODUCT_ASSETS = 4;
/** ECOMM-195: combinaciones de color que admite un producto, y largo del nombre opcional de cada una. */
export const MAX_COLOR_COMBINATIONS = 20;
export const COMBINATION_NAME_MAX = 40;
/** ECOMM-203: largo máximo del nombre de un color guardado en una variante: el mismo de un valor de la paleta (LABEL_MAX). */
export const COLOR_NAME_MAX = 60;

/** ECOMM-195: nombre de una combinación en la ficha: el que le dio el almacenista o, si no tiene, «Color N». */
export function combinationTitle(combination: { nombre?: string | null }, index: number) {
    return combination.nombre?.trim() || `Color ${index + 1}`;
}

export const presetColors: Record<string, string> = {
    Negro: '#000000', Blanco: '#ffffff', Café: '#6f4e37', Beige: '#f5f5dc',
    Azul: '#0000ff', Rojo: '#ff0000', Rosa: '#ffc0cb', Miel: '#d99a26',
    Gris: '#808080', Verde: '#008000', Amarillo: '#ffff00', Morado: '#800080',
};

/** Código de color en HEX (#rrggbb) desde HEX corto o largo, rgb(), cmyk() o un color predefinido; nada si no se reconoce. */
export function hexFromColorCode(input: string): string | undefined {
    const value = input.trim();
    if (/^#[\da-f]{6}$/i.test(value)) return value.toLowerCase();
    if (/^#[\da-f]{3}$/i.test(value)) return `#${[...value.slice(1)].map(c => c + c).join('')}`.toLowerCase();
    const rgb = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+)?\s*\)$/i.exec(value);
    if (rgb) {
        const channels = rgb.slice(1, 4).map(Number);
        if (channels.some(channel => channel > 255)) return;
        return `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
    }
    const cmyk = /^cmyk\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*\)$/i.exec(value);
    if (cmyk) {
        const channels = cmyk.slice(1).map(channel => Number.parseFloat(channel) / (channel.endsWith('%') ? 100 : 1));
        if (channels.some(channel => !Number.isFinite(channel) || channel < 0 || channel > 1)) return;
        return `#${channels.slice(0, 3).map(channel => Math.round(255 * (1 - channel) * (1 - channels[3])).toString(16).padStart(2, '0')).join('')}`;
    }
    return presetColors[Object.keys(presetColors).find(name => name.toLowerCase() === value.toLowerCase()) ?? ''];
}

export type ColorCombination = Partial<Record<
    'primarioNombre' | 'primarioCodigo' | 'secundarioNombre' | 'secundarioCodigo' | 'terciarioNombre' | 'terciarioCodigo', string | null
>>;

const SLOTS = ['primario', 'secundario', 'terciario'] as const;
const normalName = (value: string | null | undefined) => (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
const normalCode = (value: string | null | undefined) => hexFromColorCode(value ?? '') ?? (value ?? '').trim().replace(/\s+/g, '').toLowerCase();

export type RepeatedCombination = { index: number; sameAs: number; by: 'nombres' | 'códigos' };

/**
 * Combinaciones que repiten a una anterior: mismos nombres de color, en el mismo orden (sin importar mayúsculas ni
 * tildes), o mismos códigos (#000, #000000 y rgb(0,0,0) son el mismo color). Las combinaciones sin color primario no
 * cuentan: ya las rechaza la regla de datos completos.
 */
export function repeatedCombinations(combinations: readonly ColorCombination[] | null | undefined): RepeatedCombination[] {
    const list = combinations ?? [];
    const keys = list.map(combination => ({
        names: SLOTS.map(slot => normalName(combination[`${slot}Nombre`])).join('|'),
        codes: SLOTS.map(slot => normalCode(combination[`${slot}Codigo`])).join('|'),
        filled: Boolean(normalName(combination.primarioNombre) && normalCode(combination.primarioCodigo)),
    }));
    const repeated: RepeatedCombination[] = [];
    keys.forEach((key, index) => {
        if (!key.filled) return;
        for (let previous = 0; previous < index; previous++) {
            if (!keys[previous].filled) continue;
            if (keys[previous].names === key.names) { repeated.push({ index, sameAs: previous, by: 'nombres' }); return; }
            if (keys[previous].codes === key.codes) { repeated.push({ index, sameAs: previous, by: 'códigos' }); return; }
        }
    });
    return repeated;
}

export function repeatedCombinationMessage(item: RepeatedCombination) {
    return `El Color ${item.index + 1} repite al Color ${item.sameAs + 1} (mismos ${item.by}). Cambia un color o quita la combinación.`;
}

/** Lo que el servidor o el formulario saben del producto al guardarlo. */
export type ProductSnapshot = {
    names: Array<string | null | undefined>;
    codigo?: string | null;
    assetCount: number;
    genero?: string | null;
    tipo?: string | null;
    estilo?: string | null;
    combinacionesColores?: readonly ColorCombination[] | null;
    precioBase?: number | null;
    rangoTallas?: readonly string[] | null;
    capellada?: readonly string[] | null;
    suela?: readonly string[] | null;
    pesoParKg?: number | null;
};

/** Bloque de la ficha donde se completa cada dato, para llevar al almacenista hasta él. */
export type ProductSection = 'principal' | 'fotos' | 'clasificacion' | 'colores' | 'precios' | 'peso';
export type MissingProductData = { key: string; label: string; section: ProductSection };

const filled = (value: string | null | undefined) => Boolean(value?.trim());
const some = (list: readonly string[] | null | undefined) => Boolean(list?.some(filled));

/** Datos obligatorios que faltan, en el orden de la ficha; vacío si el producto está completo. */
export function missingProductData(product: ProductSnapshot): MissingProductData[] {
    const missing: MissingProductData[] = [];
    const require = (ok: boolean, key: string, label: string, section: ProductSection) => { if (!ok) missing.push({ key, label, section }); };
    require(product.names.some(filled), 'nombre', 'nombre', 'principal');
    require(filled(product.codigo), 'codigo', 'código', 'principal');
    require(product.pesoParKg != null && product.pesoParKg > 0, 'peso', 'peso por par con caja', 'peso');
    require(filled(product.genero), 'genero', 'género', 'clasificacion');
    require(filled(product.tipo), 'tipo', 'tipo', 'clasificacion');
    require(filled(product.estilo), 'estilo', 'estilo', 'clasificacion');
    require(product.assetCount > 0, 'fotos', 'al menos una foto', 'fotos');
    require((product.combinacionesColores ?? []).some(item => filled(item.primarioNombre) && filled(item.primarioCodigo)), 'colores', 'al menos una combinación de color', 'colores');
    require(product.precioBase != null && product.precioBase > 0, 'precioBase', 'precio base', 'precios');
    require(some(product.rangoTallas), 'rangoTallas', 'al menos un rango de talla', 'precios');
    require(some(product.capellada), 'capellada', 'al menos una capellada', 'precios');
    require(some(product.suela), 'suela', 'al menos una suela', 'precios');
    return missing;
}

/** «Falta completar: nombre, género y peso por par con caja.» */
export function missingProductMessage(missing: readonly MissingProductData[]) {
    const labels = missing.map(item => item.label);
    const list = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} y ${labels[labels.length - 1]}` : labels[0];
    return `Falta completar: ${list}.`;
}

export function tooManyAssetsMessage(count: number) {
    return `Un producto admite hasta ${MAX_PRODUCT_ASSETS} fotos y tiene ${count}. Quita ${count - MAX_PRODUCT_ASSETS === 1 ? 'una' : count - MAX_PRODUCT_ASSETS}.`;
}
