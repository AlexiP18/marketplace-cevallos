/**
 * ECOMM-198: tabla de combinaciones de un producto (color × capellada × suela en filas, tallas en columnas) con la
 * cantidad que se ingresa a una percha en cada celda. Módulo puro, sin React ni API: lo usa el gestor de variantes y lo
 * prueba test/ecomm198.test.cjs.
 */
export type GridOption = { id: string; name: string };
export type GridRow = { key: string; color: GridOption; upper: GridOption; sole: GridOption };
export type GridVariant = { id: string; optionIds: string[]; stock: number };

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

/** ECOMM-203: filtros de la tabla. Vacío o `false`: sin filtrar. */
export type GridFilters = { color: string; upper: string; sole: string; range: string; withoutStock: boolean };
export const NO_FILTERS: GridFilters = { color: '', upper: '', sole: '', range: '', withoutStock: false };
export const activeFilters = (filters: GridFilters) =>
    [filters.color, filters.upper, filters.sole, filters.range].filter(Boolean).length + (filters.withoutStock ? 1 : 0);

/**
 * ECOMM-203: filas y tallas visibles con los filtros. «Sin existencias» deja las filas sin pares en percha en ninguna de
 * sus tallas visibles (ni variantes con stock). El filtro de rango deja solo sus tallas y las filas que aplican a él.
 */
export function filterGrid(rows: GridRow[], sizes: GridOption[], variants: GridVariant[], filters: GridFilters,
    applies: CellApplies = always, sizeInRange: (size: GridOption, range: string) => boolean = () => true) {
    const visibleSizes = filters.range ? sizes.filter(size => sizeInRange(size, filters.range)) : sizes;
    const visibleRows = rows.filter(row =>
        (!filters.color || row.color.id === filters.color)
        && (!filters.upper || row.upper.id === filters.upper)
        && (!filters.sole || row.sole.id === filters.sole)
        && (!filters.range || visibleSizes.some(size => applies(row, size) || variantForCell(variants, cellOptionIds(row, size))))
        && (!filters.withoutStock || visibleSizes.every(size => (variantForCell(variants, cellOptionIds(row, size))?.stock ?? 0) <= 0)));
    return { rows: visibleRows, sizes: visibleSizes };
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

export const cellKey = (row: Pick<GridRow, 'key'>, size: GridOption) => `${row.key}|${size.id}`;

/** Opciones de la variante de una celda, en el orden en que se crean: color, talla, capellada y suela. */
export const cellOptionIds = (row: GridRow, size: GridOption) => [row.color.id, size.id, row.upper.id, row.sole.id];

/** Variante existente con exactamente esas cuatro opciones. */
export function variantForCell(variants: GridVariant[], optionIds: string[]): GridVariant | undefined {
    return variants.find(variant => variant.optionIds.length === optionIds.length && optionIds.every(id => variant.optionIds.includes(id)));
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

export type PriceRules = {
    precioBase?: number | null;
    margenGanancia?: number | null;
    ajustesRangoTalla?: Array<{ rangoTalla?: string | null; ajuste?: number | null } | null> | null;
    ajustesCapellada?: Array<{ capellada?: string | null; ajuste?: number | null } | null> | null;
    ajustesSuela?: Array<{ suela?: string | null; ajuste?: number | null } | null> | null;
    extrasPrecio?: Array<{ ajuste?: number | null } | null> | null;
};

/** Precio de una variante, con la misma regla que la ficha: (base + ajustes + extras) × (1 + margen). En centavos. */
export function variantPrice(rules: PriceRules, choice: { range?: string; upper: string; sole: string }): number {
    const range = rules.ajustesRangoTalla?.find(item => item?.rangoTalla === choice.range)?.ajuste ?? 0;
    const upper = rules.ajustesCapellada?.find(item => item?.capellada === choice.upper)?.ajuste ?? 0;
    const sole = rules.ajustesSuela?.find(item => item?.suela === choice.sole)?.ajuste ?? 0;
    const extras = rules.extrasPrecio?.reduce((total, item) => total + (item?.ajuste ?? 0), 0) ?? 0;
    return Math.round(((rules.precioBase ?? 0) + range + upper + sole + extras) * (1 + (rules.margenGanancia ?? 0) / 10000));
}

export type GridSummary = {
    combinations: number;
    existing: number;
    toCreate: number;
    pairsInStock: number;
    pairsToReceive: number;
    byColor: Array<{ color: string; existing: number; possible: number; pairsInStock: number; pairsToReceive: number }>;
};

/** Resumen bajo la tabla: combinaciones posibles, variantes creadas, las que se crearán al guardar y pares por color. */
export function gridSummary(rows: GridRow[], sizes: GridOption[], variants: GridVariant[], quantities: Record<string, string>, applies: CellApplies = always): GridSummary {
    const summary: GridSummary = { combinations: 0, existing: 0, toCreate: 0, pairsInStock: 0, pairsToReceive: 0, byColor: [] };
    const colors = new Map<string, GridSummary['byColor'][number]>();
    for (const row of rows) {
        const color = colors.get(row.color.id) ?? { color: row.color.name, existing: 0, possible: 0, pairsInStock: 0, pairsToReceive: 0 };
        colors.set(row.color.id, color);
        for (const size of sizes) {
            if (!applies(row, size)) continue;
            const variant = variantForCell(variants, cellOptionIds(row, size));
            const quantity = parseQuantity(quantities[cellKey(row, size)] ?? '') ?? 0;
            summary.combinations += 1;
            color.possible += 1;
            if (variant) { summary.existing += 1; color.existing += 1; summary.pairsInStock += variant.stock; color.pairsInStock += variant.stock; }
            else if (quantity > 0) summary.toCreate += 1;
            summary.pairsToReceive += quantity;
            color.pairsToReceive += quantity;
        }
    }
    summary.byColor = [...colors.values()];
    return summary;
}
