/**
 * ECOMM-205: niveles y columnas de una percha, y la posición de un par dentro de ella. Puro: lo usan el servidor (que
 * valida) y el dashboard (que dibuja el mapa y los selectores). La percha tiene un solo QR; el nivel y la columna se
 * eligen en pantalla al ubicar. El nivel 1 es el de abajo.
 */
export const MAX_SHELF_LEVELS = 20;
export const MAX_LEVEL_COLUMNS = 30;

export type ShelfLayout = { levels: number; columnsPerLevel: number[] };
export type ShelfPosition = { level: number | null; column: number | null };

const whole = (value: unknown) => typeof value === 'number' && Number.isInteger(value);

/**
 * Normaliza la forma de una percha. `columnsPerLevel` va vacío si ningún nivel tiene columnas; si no, lleva un valor
 * por nivel (0 = ese nivel no tiene columnas). Lanza un `Error` con el mensaje para el usuario.
 */
export function normalizeShelfLayout(levels: unknown, columnsPerLevel: unknown): ShelfLayout {
    const count = levels == null ? 1 : levels;
    if (!whole(count) || (count as number) < 1 || (count as number) > MAX_SHELF_LEVELS) throw new Error(`Una percha tiene de 1 a ${MAX_SHELF_LEVELS} niveles.`);
    const columns = columnsPerLevel == null ? [] : columnsPerLevel;
    if (!Array.isArray(columns) || columns.some(value => !whole(value) || value < 0 || value > MAX_LEVEL_COLUMNS)) {
        throw new Error(`Cada nivel tiene de 0 a ${MAX_LEVEL_COLUMNS} columnas.`);
    }
    if (columns.length && columns.length !== count) throw new Error(`Escribiste ${columns.length === 1 ? '1 número' : `${columns.length} números`} de columnas para ${count === 1 ? '1 nivel' : `${count} niveles`}. Indica las columnas de cada nivel, separadas por comas, o deja el campo vacío si ningún nivel tiene columnas.`);
    return { levels: count as number, columnsPerLevel: columns.every(value => value === 0) ? [] : [...columns] as number[] };
}

/** Columnas de un nivel; 0 si no tiene. */
export function levelColumns(layout: ShelfLayout, level: number) {
    return layout.columnsPerLevel[level - 1] ?? 0;
}

/** La percha no se divide: un nivel y sin columnas. */
export function isSimpleShelf(layout: ShelfLayout) {
    return layout.levels === 1 && !layout.columnsPerLevel.length;
}

/**
 * Valida la posición elegida al ubicar un par. En una percha de un nivel sin columnas la posición es el nivel 1. En
 * las demás el nivel es obligatorio, y la columna también si ese nivel tiene columnas.
 */
export function validatePosition(layout: ShelfLayout, level: unknown, column: unknown): { level: number; column: number | null } {
    const chosenLevel = level == null || level === '' ? (layout.levels === 1 ? 1 : null) : Number(level);
    if (chosenLevel == null) throw new Error('Elige el nivel de la percha donde dejas la caja.');
    if (!Number.isInteger(chosenLevel) || chosenLevel < 1 || chosenLevel > layout.levels) throw new Error(`Esta percha tiene ${layout.levels === 1 ? '1 nivel' : `${layout.levels} niveles`}.`);
    const columns = levelColumns(layout, chosenLevel);
    if (!columns) {
        if (column != null && column !== '') throw new Error(`El nivel ${chosenLevel} no tiene columnas.`);
        return { level: chosenLevel, column: null };
    }
    if (column == null || column === '') throw new Error(`Elige la columna del nivel ${chosenLevel}.`);
    const chosenColumn = Number(column);
    if (!Number.isInteger(chosenColumn) || chosenColumn < 1 || chosenColumn > columns) throw new Error(`El nivel ${chosenLevel} tiene ${columns === 1 ? '1 columna' : `${columns} columnas`}.`);
    return { level: chosenLevel, column: chosenColumn };
}

/** Si una posición guardada sigue existiendo con la forma nueva de la percha. */
export function positionFits(layout: ShelfLayout, position: ShelfPosition) {
    if (position.level == null) return true;
    if (position.level > layout.levels) return false;
    return position.column == null || position.column <= levelColumns(layout, position.level);
}

/** Etiqueta corta («N2-C3», «N1»); vacía sin posición. */
export function positionCode(position: ShelfPosition) {
    if (position.level == null) return '';
    return position.column == null ? `N${position.level}` : `N${position.level}-C${position.column}`;
}

/** Etiqueta larga («nivel 2, columna 3»); vacía sin posición. */
export function positionText(position: ShelfPosition) {
    if (position.level == null) return '';
    return position.column == null ? `nivel ${position.level}` : `nivel ${position.level}, columna ${position.column}`;
}

/** Orden de recorrido: nivel y columna de menor a mayor; sin posición, al final. */
export function comparePositions(a: ShelfPosition, b: ShelfPosition) {
    const level = (a.level ?? Number.MAX_SAFE_INTEGER) - (b.level ?? Number.MAX_SAFE_INTEGER);
    return level || (a.column ?? Number.MAX_SAFE_INTEGER) - (b.column ?? Number.MAX_SAFE_INTEGER);
}

/** Resumen de la forma: «3 niveles · columnas 4, 4, 2» o «1 nivel, sin columnas». */
export function layoutSummary(layout: ShelfLayout) {
    const levels = layout.levels === 1 ? '1 nivel' : `${layout.levels} niveles`;
    return layout.columnsPerLevel.length ? `${levels} · columnas ${layout.columnsPerLevel.join(', ')}` : `${levels}, sin columnas`;
}

/** Interpreta «4, 4, 2» (lo que se escribe en el formulario) como columnas por nivel. Vacío: sin columnas. */
export function parseColumnsText(value: string) {
    const text = value.trim();
    if (!text) return [];
    return text.split(/[\s,;]+/).filter(Boolean).map(part => /^\d+$/.test(part) ? Number(part) : Number.NaN);
}
