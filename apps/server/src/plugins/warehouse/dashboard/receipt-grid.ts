import { stockSplit, type CellApplies, type GridOption, type GridRow, type GridVariant, type StockSplit } from '../../shared/variant-grid';
import { STEPS, colorCodesOf, type ChoiceGroup, type ChoiceVariant, type StepKey } from './variant-choice';

/** ECOMM-216: tabla de «Ingreso del taller» con las variantes que el producto ya tiene. Puro. */
export type ReceiptVariantData = ChoiceVariant & { stockLevels: Array<{ stockLocationId: string; stockOnHand: number; stockAllocated: number }> };
export type ReceiptColor = GridOption & { colors: Array<{ nombre: string; codigo: string }> };
export type ReceiptGridVariant = GridVariant & { sku: string; split: StockSplit };
export type ReceiptGrid = {
    rows: GridRow[]; sizes: GridOption[]; colors: ReceiptColor[]; uppers: GridOption[]; soles: GridOption[];
    variants: ReceiptGridVariant[];
    /** SKU que repiten las opciones de otra variante: no tienen una celda propia. */ repeated: string[];
};

/**
 * ECOMM-222: variantes que ya tuvieron un ingreso en el almacén y cuántas faltan. Las que solo están definidas en la ficha
 * no entran a la tabla: su primer ingreso se registra en «Gestionar variantes».
 */
export function receivedOnly<T extends { id: string }>(variants: readonly T[], received: readonly string[]) {
    const known = new Set(received.map(String));
    const own = variants.filter(variant => known.has(String(variant.id)));
    return { variants: own, missing: variants.length - own.length };
}

/** ECOMM-222: solo las tallas que tiene alguna de las filas a la vista. */
export const sizesInUse = (rows: readonly GridRow[], sizes: readonly GridOption[], applies: CellApplies) => sizes.filter(size => rows.some(row => applies(row, size)));

const NONE: GridOption = { id: '', name: '—' };

/**
 * Una fila por combinación de color, capellada y suela que tenga variantes, en el orden de las opciones del producto, y
 * una columna por talla en uso. Una característica que el producto no usa queda como «—».
 */
export function receiptGrid(groups: readonly ChoiceGroup[], variants: readonly ReceiptVariantData[], shelves: Set<string> | null): ReceiptGrid {
    const optionsOf = (key: StepKey) => {
        const kinds = STEPS.find(step => step.key === key)!.kinds;
        return groups.filter(group => kinds.some(kind => group.code.toLowerCase().includes(kind))).flatMap(group => group.options);
    };
    const own = { color: optionsOf('color'), capellada: optionsOf('capellada'), suela: optionsOf('suela'), talla: optionsOf('talla') };
    const optionOf = (key: StepKey, variant: ChoiceVariant): GridOption => own[key].find(option => variant.optionIds.includes(option.id)) ?? (key === 'talla' ? { id: '', name: 'Única' } : NONE);
    const rows = new Map<string, GridRow>();
    const sizes = new Map<string, GridOption>();
    const cells = new Map<string, ReceiptGridVariant>();
    const repeated: string[] = [];
    for (const variant of variants) {
        const [color, size, upper, sole] = [optionOf('color', variant), optionOf('talla', variant), optionOf('capellada', variant), optionOf('suela', variant)];
        const optionIds = [color.id, size.id, upper.id, sole.id];
        const key = optionIds.join('|');
        if (cells.has(key)) { repeated.push(variant.sku); continue; }
        const split = stockSplit(variant.stockLevels, shelves);
        cells.set(key, { id: variant.id, sku: variant.sku, optionIds, stock: split.sellable, split });
        const rowKey = [color.id, upper.id, sole.id].join('|');
        if (!rows.has(rowKey)) rows.set(rowKey, { key: rowKey, color, upper, sole });
        sizes.set(size.id, size);
    }
    const place = (key: StepKey, id: string) => own[key].findIndex(option => option.id === id);
    const ordered = [...rows.values()].sort((a, b) => place('color', a.color.id) - place('color', b.color.id) || place('capellada', a.upper.id) - place('capellada', b.upper.id) || place('suela', a.sole.id) - place('suela', b.sole.id));
    const used = (pick: (row: GridRow) => GridOption) => [...new Map(ordered.map(pick).filter(option => option.id).map(option => [option.id, option])).values()];
    return {
        rows: ordered,
        sizes: [...sizes.values()].sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })),
        colors: used(row => row.color).map(color => ({
            id: color.id, name: color.name,
            colors: colorCodesOf(variants.find(variant => variant.optionIds.includes(color.id) && variant.colorCodes?.length), own.color.find(option => option.id === color.id)).map(codigo => ({ nombre: '', codigo })),
        })),
        uppers: used(row => row.upper), soles: used(row => row.sole),
        variants: [...cells.values()], repeated,
    };
}
