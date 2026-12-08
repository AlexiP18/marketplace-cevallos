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

/** ECOMM-199: colores, capelladas y suelas que el almacén eligió manejar. */
export type CombinationChoice = { colors: string[]; uppers: string[]; soles: string[] };

export const allCombinations = (colors: GridOption[], uppers: GridOption[], soles: GridOption[]): CombinationChoice =>
    ({ colors: colors.map(item => item.id), uppers: uppers.map(item => item.id), soles: soles.map(item => item.id) });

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
export function gridTotals(rows: GridRow[], sizes: GridOption[], quantities: Record<string, string>): GridTotals {
    const totals: GridTotals = { rows: {}, columns: Object.fromEntries(sizes.map(size => [size.id, 0])), total: 0, invalid: [] };
    for (const row of rows) {
        totals.rows[row.key] = 0;
        for (const size of sizes) {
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
export function gridSummary(rows: GridRow[], sizes: GridOption[], variants: GridVariant[], quantities: Record<string, string>): GridSummary {
    const summary: GridSummary = { combinations: rows.length * sizes.length, existing: 0, toCreate: 0, pairsInStock: 0, pairsToReceive: 0, byColor: [] };
    const colors = new Map<string, GridSummary['byColor'][number]>();
    for (const row of rows) {
        const color = colors.get(row.color.id) ?? { color: row.color.name, existing: 0, possible: 0, pairsInStock: 0, pairsToReceive: 0 };
        colors.set(row.color.id, color);
        for (const size of sizes) {
            const variant = variantForCell(variants, cellOptionIds(row, size));
            const quantity = parseQuantity(quantities[cellKey(row, size)] ?? '') ?? 0;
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
