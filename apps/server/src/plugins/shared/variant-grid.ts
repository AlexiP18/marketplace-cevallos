/**
 * ECOMM-198: tabla de combinaciones de un producto (color × capellada × suela en filas, tallas en columnas) con los
 * pares que ingresan en cada celda. Módulo puro, sin React ni API. ECOMM-216: lo comparten «Gestionar variantes»
 * (Catálogo) e «Ingreso del taller» (Bodega).
 */
export type GridOption = { id: string; name: string };
export type GridRow = { key: string; color: GridOption; upper: GridOption; sole: GridOption };
export type GridVariant = {
    id: string; optionIds: string[]; stock: number;
    /** ECOMM-220: pares ingresados que faltan ubicar en una percha. */ incoming?: number;
    /** ECOMM-220: tiene pares en el almacén o reservados; no se puede quitar. */ held?: boolean;
};

/** Máximo de pares por celda en un ingreso (el servidor acepta hasta 100000 por recepción). */
export const MAX_CELL_QUANTITY = 999;

/** Todas las combinaciones posibles de color, capellada y suela, en el orden de cada lista. */
export function gridRows(colors: GridOption[], uppers: GridOption[], soles: GridOption[]): GridRow[] {
    return colors.flatMap(color => uppers.flatMap(upper => soles.map(sole => ({ key: [color.id, upper.id, sole.id].join('|'), color, upper, sole }))));
}

/** ECOMM-199: colores, capelladas y suelas que el almacén eligió manejar. ECOMM-203: también los rangos de talla. */
export type CombinationChoice = { colors: string[]; uppers: string[]; soles: string[]; ranges: string[] };

export const allCombinations = (colors: GridOption[], uppers: GridOption[], soles: GridOption[], ranges: readonly string[] = []): CombinationChoice =>
    ({ colors: colors.map(item => item.id), uppers: uppers.map(item => item.id), soles: soles.map(item => item.id), ranges: [...ranges] });

/**
 * ECOMM-220: elección guardada. Una lista `null` son todas las opciones de la ficha, también las que se agreguen después;
 * así, quien maneja todo no tiene que volver a elegir al sumar un color.
 */
export type SavedChoice = { colors: string[] | null; uppers: string[] | null; soles: string[] | null; ranges: string[] | null; excluded: string[] };
const CHOICE_KEYS = ['colors', 'uppers', 'soles', 'ranges'] as const;

export function savedFromChoice(choice: CombinationChoice, all: CombinationChoice, excluded: Iterable<string>): SavedChoice {
    // Una elección sin rangos son todos los rangos (ECOMM-203).
    const axis = (key: typeof CHOICE_KEYS[number]) => key === 'ranges' && !choice.ranges.length || all[key].every(id => choice[key].includes(id)) ? null : all[key].filter(id => choice[key].includes(id));
    return { colors: axis('colors'), uppers: axis('uppers'), soles: axis('soles'), ranges: axis('ranges'), excluded: [...excluded].sort() };
}

/** La elección guardada, sin las opciones que ya no están en la ficha. `null` si de alguna lista no quedó ninguna. */
export function choiceFromSaved(saved: SavedChoice, all: CombinationChoice): CombinationChoice | null {
    const axis = (key: typeof CHOICE_KEYS[number]) => saved[key] ? all[key].filter(id => saved[key]!.includes(id)) : all[key];
    const choice = { colors: axis('colors'), uppers: axis('uppers'), soles: axis('soles'), ranges: axis('ranges') };
    return choice.colors.length && choice.uppers.length && choice.soles.length ? choice : null;
}

export const sameSavedChoice = (a: SavedChoice | null, b: SavedChoice) => a !== null && JSON.stringify([...CHOICE_KEYS.map(key => a[key]), [...a.excluded].sort()]) === JSON.stringify([...CHOICE_KEYS.map(key => b[key]), b.excluded]);

/**
 * ECOMM-220: opciones que no se pueden desmarcar porque alguna de sus variantes tiene pares. `rangesOf` da los rangos que
 * contienen una talla.
 */
export function heldOptions(rows: readonly GridRow[], sizes: readonly GridOption[], variants: readonly GridVariant[], rangesOf: (size: string) => string[]) {
    const held = { colors: new Set<string>(), uppers: new Set<string>(), soles: new Set<string>(), ranges: new Set<string>() };
    for (const row of rows) for (const size of sizes) {
        if (!variantForCell(variants, cellOptionIds(row, size))?.held) continue;
        held.colors.add(row.color.id); held.uppers.add(row.upper.id); held.soles.add(row.sole.id);
        rangesOf(size.name).forEach(range => held.ranges.add(range));
    }
    return held;
}

/** ECOMM-203: ¿una celda (fila y talla) se puede crear? La define quien arma la tabla: rangos de la combinación y elegidos. */
export type CellApplies = (row: GridRow, size: GridOption) => boolean;
const always: CellApplies = () => true;

/**
 * ECOMM-203: rango de talla de una combinación de color. `colorRanges` son los rangos marcados en la combinación (vacío:
 * todos los del producto); `chosen`, los elegidos para la tabla (vacío: todos). Una talla aplica si cae en un rango que
 * esté en los dos. `rangeOf` da los rangos que contienen una talla.
 */
export function sizeApplies(size: string, colorRanges: readonly string[], chosen: readonly string[], rangesOf: (size: string) => string[]): boolean {
    const ranges = rangesOf(size);
    return ranges.some(range => (!colorRanges.length || colorRanges.includes(range)) && (!chosen.length || chosen.includes(range)));
}

/** ECOMM-203: filtros de la tabla. ECOMM-204: cada filtro admite varias opciones; vacío o `false`: sin filtrar. */
export type GridFilters = { colors: string[]; uppers: string[]; soles: string[]; ranges: string[]; withoutStock: boolean };
export const NO_FILTERS: GridFilters = { colors: [], uppers: [], soles: [], ranges: [], withoutStock: false };
export const activeFilters = (filters: GridFilters) =>
    [filters.colors, filters.uppers, filters.soles, filters.ranges].filter(list => list.length).length + (filters.withoutStock ? 1 : 0);

/**
 * ECOMM-203: filas y tallas visibles con los filtros. El filtro de rango deja solo sus tallas y las filas que aplican a
 * ellos. ECOMM-204: «Sin existencias» deja las filas con alguna talla en 0 pares en percha y, de las tallas, solo las que
 * están en 0 en alguna de esas filas. `withStock` marca las celdas que quedan a la vista pero tienen pares: la tabla las
 * muestra vacías.
 */
export function filterGrid(rows: GridRow[], sizes: GridOption[], variants: GridVariant[], filters: GridFilters,
    applies: CellApplies = always, sizeInRange: (size: GridOption, range: string) => boolean = () => true) {
    const ranged = filters.ranges.length ? sizes.filter(size => filters.ranges.some(range => sizeInRange(size, range))) : sizes;
    const exists = (row: GridRow, size: GridOption) => applies(row, size) || Boolean(variantForCell(variants, cellOptionIds(row, size)));
    const empty = (row: GridRow, size: GridOption) => exists(row, size) && (variantForCell(variants, cellOptionIds(row, size))?.stock ?? 0) <= 0;
    const visibleRows = rows.filter(row =>
        (!filters.colors.length || filters.colors.includes(row.color.id))
        && (!filters.uppers.length || filters.uppers.includes(row.upper.id))
        && (!filters.soles.length || filters.soles.includes(row.sole.id))
        && (!filters.ranges.length || ranged.some(size => exists(row, size)))
        && (!filters.withoutStock || ranged.some(size => empty(row, size))));
    const visibleSizes = filters.withoutStock ? ranged.filter(size => visibleRows.some(row => empty(row, size))) : ranged;
    return {
        rows: visibleRows,
        sizes: visibleSizes,
        withStock: (row: GridRow, size: GridOption) => filters.withoutStock && exists(row, size) && !empty(row, size),
    };
}

/**
 * ECOMM-199: filas de la tabla según lo elegido. Una combinación que ya tiene variantes se muestra siempre, para que su
 * stock no desaparezca de la tabla. Sin elección (`null`) quedan solo esas.
 */
export function chosenRows(rows: GridRow[], choice: CombinationChoice | null, sizes: GridOption[], variants: GridVariant[]): GridRow[] {
    return rows.filter(row =>
        (choice && choice.colors.includes(row.color.id) && choice.uppers.includes(row.upper.id) && choice.soles.includes(row.sole.id))
        || sizes.some(size => variantForCell(variants, cellOptionIds(row, size))));
}

/** ECOMM-204: columnas de atributos que pueden quedar fijas, en el orden de la tabla. «Subtotal» queda siempre fija. */
export const PINNABLE_COLUMNS = ['color', 'upper', 'sole'] as const;
export type PinnedColumn = typeof PINNABLE_COLUMNS[number];
export const MAX_PINNED = 2;

/**
 * ECOMM-204: columnas fijas guardadas en el navegador. Acepta la lista nueva o el valor único de ECOMM-203 («none» era
 * ninguna). Deja solo columnas conocidas, sin repetir, en el orden de la tabla y hasta dos.
 */
export function normalizePinned(value: unknown): PinnedColumn[] {
    const list = Array.isArray(value) ? value : typeof value === 'string' && value !== 'none' ? [value] : [];
    return PINNABLE_COLUMNS.filter(column => list.includes(column)).slice(0, MAX_PINNED);
}

/** ECOMM-204: distancia al borde izquierdo de cada columna fija: la suma de los anchos de las fijas anteriores. */
export function pinnedOffsets(pinned: readonly PinnedColumn[], widths: Partial<Record<PinnedColumn, number>>) {
    const offsets: Partial<Record<PinnedColumn, number>> = {};
    let left = 0;
    for (const column of PINNABLE_COLUMNS) {
        if (!pinned.includes(column)) continue;
        offsets[column] = left;
        left += widths[column] ?? 0;
    }
    return offsets;
}

export const cellKey = (row: Pick<GridRow, 'key'>, size: GridOption) => `${row.key}|${size.id}`;

/** Opciones de la variante de una celda, en el orden en que se crean: color, talla, capellada y suela. */
export const cellOptionIds = (row: GridRow, size: GridOption) => [row.color.id, size.id, row.upper.id, row.sole.id];

/**
 * ECOMM-212: índice de cada lista de variantes por su conjunto de opciones. La tabla busca la variante de cada celda
 * varias veces por render: recorrer la lista entera en cada búsqueda bloqueaba la página con cientos de variantes.
 */
const variantIndexes = new WeakMap<readonly GridVariant[], Map<string, GridVariant>>();
const optionsKey = (optionIds: readonly string[]) => [...optionIds].sort().join('|');
function indexOf<T extends GridVariant>(variants: readonly T[]): Map<string, T> {
    let index = variantIndexes.get(variants) as Map<string, T> | undefined;
    if (!index) {
        index = new Map();
        // Si dos variantes tienen las mismas opciones, gana la primera, como al recorrer la lista.
        for (const variant of variants) { const key = optionsKey(variant.optionIds); if (!index.has(key)) index.set(key, variant); }
        variantIndexes.set(variants, index);
    }
    return index;
}

/** Variante existente con exactamente esas cuatro opciones. */
export function variantForCell<T extends GridVariant>(variants: readonly T[], optionIds: string[]): T | undefined {
    return indexOf(variants).get(optionsKey(optionIds));
}

/** Texto de una celda a cantidad: vacío es 0; un entero de 0 a 999; cualquier otra cosa es `null` (inválido). */
export function parseQuantity(value: string): number | null {
    const text = value.trim();
    if (!text) return 0;
    if (!/^\d{1,4}$/.test(text)) return null;
    const quantity = Number(text);
    return quantity <= MAX_CELL_QUANTITY ? quantity : null;
}

export type GridTotals = { rows: Record<string, number>; columns: Record<string, number>; total: number; invalid: string[] };

/** Subtotales por fila y por talla, y el total. Las celdas inválidas no suman y se listan aparte. */
export function gridTotals(rows: GridRow[], sizes: GridOption[], quantities: Record<string, string>, applies: CellApplies = always): GridTotals {
    const totals: GridTotals = { rows: {}, columns: Object.fromEntries(sizes.map(size => [size.id, 0])), total: 0, invalid: [] };
    for (const row of rows) {
        totals.rows[row.key] = 0;
        for (const size of sizes) {
            if (!applies(row, size)) continue;
            const key = cellKey(row, size);
            const quantity = parseQuantity(quantities[key] ?? '');
            if (quantity == null) { totals.invalid.push(key); continue; }
            totals.rows[row.key] += quantity;
            totals.columns[size.id] += quantity;
            totals.total += quantity;
        }
    }
    return totals;
}

export type GridSummary = {
    combinations: number;
    existing: number;
    toCreate: number;
    pairsInStock: number;
    /** ECOMM-220: pares ingresados que faltan ubicar en una percha. */ pairsIncoming: number;
    pairsToReceive: number;
    byColor: Array<{ color: string; existing: number; possible: number; pairsInStock: number; pairsIncoming: number; pairsToReceive: number }>;
};

/** Resumen bajo la tabla: combinaciones posibles, variantes creadas, las que se crearán al guardar y pares por color. */
export function gridSummary(rows: GridRow[], sizes: GridOption[], variants: GridVariant[], quantities: Record<string, string>, applies: CellApplies = always): GridSummary {
    const summary: GridSummary = { combinations: 0, existing: 0, toCreate: 0, pairsInStock: 0, pairsIncoming: 0, pairsToReceive: 0, byColor: [] };
    const colors = new Map<string, GridSummary['byColor'][number]>();
    for (const row of rows) {
        const color = colors.get(row.color.id) ?? { color: row.color.name, existing: 0, possible: 0, pairsInStock: 0, pairsIncoming: 0, pairsToReceive: 0 };
        colors.set(row.color.id, color);
        for (const size of sizes) {
            if (!applies(row, size)) continue;
            const variant = variantForCell(variants, cellOptionIds(row, size));
            const quantity = parseQuantity(quantities[cellKey(row, size)] ?? '') ?? 0;
            summary.combinations += 1;
            color.possible += 1;
            if (variant) {
                summary.existing += 1; color.existing += 1;
                summary.pairsInStock += variant.stock; color.pairsInStock += variant.stock;
                summary.pairsIncoming += variant.incoming ?? 0; color.pairsIncoming += variant.incoming ?? 0;
            }
            else if (quantity > 0) summary.toCreate += 1;
            summary.pairsToReceive += quantity;
            color.pairsToReceive += quantity;
        }
    }
    summary.byColor = [...colors.values()];
    return summary;
}

/** ECOMM-209: filas por página de la tabla de combinaciones; 0 son todas. */
export const PAGE_SIZES = [10, 25, 50, 100, 0] as const;
export const DEFAULT_PAGE_SIZE = 25;
export const normalizePageSize = (value: unknown) => (PAGE_SIZES as readonly number[]).includes(Number(value)) && value !== null && value !== '' ? Number(value) : DEFAULT_PAGE_SIZE;

/** Página de una lista. Una página que ya no existe (por un filtro o al quitar filas) pasa a ser la última. */
export function pageOf<T>(items: readonly T[], page: number, size: number) {
    const pages = size > 0 ? Math.max(1, Math.ceil(items.length / size)) : 1;
    const current = Math.min(Math.max(0, page), pages - 1);
    const start = size > 0 ? current * size : 0;
    const visible = size > 0 ? items.slice(start, start + size) : [...items];
    return { items: visible, page: current, pages, from: visible.length ? start + 1 : 0, to: start + visible.length };
}

export type StockSplit = { sellable: number; unlocated: number; total: number };

/** Pares libres en percha (se venden) frente a pares fuera de percha (no se venden). */
export function stockSplit(levels: Array<{ stockOnHand: number; stockAllocated: number; stockLocationId: string }>, shelves: Set<string> | null): StockSplit {
    const total = levels.reduce((sum, level) => sum + level.stockOnHand, 0);
    if (!shelves) return { sellable: total, unlocated: 0, total };
    let sellable = 0;
    let unlocated = 0;
    for (const level of levels) {
        if (shelves.has(String(level.stockLocationId))) sellable += Math.max(0, level.stockOnHand - level.stockAllocated);
        else unlocated += level.stockOnHand;
    }
    return { sellable, unlocated, total };
}

export function stockTitle(sku: string, split: StockSplit) {
    return split.unlocated > 0
        ? `${sku}: ${split.sellable} pares en percha se venden; ${split.unlocated} sin ubicar no se venden hasta ubicarlos en Bodega → Recepción y perchas.`
        : `${sku}: ${split.sellable} pares en percha`;
}

export type VariantOptionKind = 'color' | 'size' | 'capellada' | 'suela';

/** Grupo de opciones de la variante por su código. ECOMM-239: aquí para que también lo use el servidor al aplicar precios. */
export function optionGroupMatches(code: string, kind: VariantOptionKind) {
    const normalized = code.toLowerCase();
    if (kind === 'color') return ['calzado-color', 'color', 'colour'].includes(normalized) || normalized.startsWith('calzado-color-');
    if (kind === 'size') return ['calzado-talla', 'talla', 'size'].includes(normalized) || normalized.startsWith('calzado-talla-');
    return normalized === `calzado-${kind}` || normalized === kind || normalized.startsWith(`calzado-${kind}-`);
}
