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

/** Posición de una etiqueta corta; sin nivel ni columna si está vacía. */
export function parsePositionCode(code: string): ShelfPosition {
    const match = /^N(\d+)(?:-C(\d+))?$/.exec(code);
    return { level: match ? Number(match[1]) : null, column: match?.[2] ? Number(match[2]) : null };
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

/**
 * ECOMM-209: convención del código de una percha nueva: «P-», la letra de la fila o el pasillo y un número de dos cifras
 * («P-A01»). Las perchas que ya tienen otro código lo conservan.
 */
export const SHELF_ROWS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
export const MAX_SHELF_NUMBER = 99;

export function shelfCode(row: string, number: number) {
    return `P-${row}${String(number).padStart(2, '0')}`;
}

/** Fila y número de un código con la convención; `null` si usa otro formato. */
export function parseShelfCode(code: string): { row: string; number: number } | null {
    const match = /^P-([A-Z])(\d{2})$/.exec(code.trim().toUpperCase());
    return match && Number(match[2]) > 0 ? { row: match[1], number: Number(match[2]) } : null;
}

/** Primer número libre de una fila; `null` si la fila está completa. */
export function nextShelfNumber(codes: readonly string[], row: string) {
    const used = new Set(codes.flatMap(code => { const parsed = parseShelfCode(code); return parsed?.row === row ? [parsed.number] : []; }));
    for (let number = 1; number <= MAX_SHELF_NUMBER; number += 1) if (!used.has(number)) return number;
    return null;
}

/** Sugerencia para la percha siguiente: la última fila en uso (A si no hay) y su primer número libre. */
export function suggestShelfCode(codes: readonly string[]): { row: string; number: number } {
    const rows = codes.flatMap(code => parseShelfCode(code)?.row ?? []).sort();
    const start = Math.max(0, SHELF_ROWS.indexOf(rows[rows.length - 1] ?? 'A'));
    for (const row of SHELF_ROWS.slice(start)) {
        const number = nextShelfNumber(codes, row);
        if (number) return { row, number };
    }
    return { row: 'A', number: 1 };
}

/**
 * ECOMM-209: columnas por nivel mientras se diseña la percha. Cada nivel tiene al menos una columna: el nivel mismo.
 * Cambiar el máximo iguala todos los niveles; cambiar los niveles conserva los que quedan.
 */
export function designColumns(layout: ShelfLayout) {
    return Array.from({ length: layout.levels }, (_, index) => Math.max(1, levelColumns(layout, index + 1)));
}
export function resizeLevels(columns: readonly number[], levels: number, maximum: number) {
    return Array.from({ length: levels }, (_, index) => Math.min(maximum, columns[index] ?? maximum));
}

/**
 * Forma que se guarda. Un nivel de una sola columna se guarda sin columnas (0), para no pedir la columna al ubicar cajas;
 * si la percha ya lo tenía guardado con 1, se respeta: sus cajas llevan «columna 1».
 */
export function layoutFromDesign(columns: readonly number[], original?: ShelfLayout): ShelfLayout {
    return normalizeShelfLayout(columns.length, columns.map((value, index) => value === 1 && (!original || levelColumns(original, index + 1) !== 1) ? 0 : value));
}

export type ShelfCellCount = { level: number | null; column: number | null; pairs: number; relocation: number };
/** ECOMM-216: cajas que entran y salen de un lugar, sin guardar todavía. */
export type ShelfPendingCount = ShelfPosition & { adding: number; leaving: number };
/** `pairs` ya cuenta lo que entra y lo que sale. */
export type DiagramCell = { level: number; column: number | null; pairs: number; relocation: number; adding: number; leaving: number };

/**
 * ECOMM-209: casillas del diagrama de una percha, con el nivel de arriba primero. Un nivel sin columnas es una sola casilla.
 * ECOMM-216: `pending` son cambios sin guardar; cada casilla los suma y los conserva aparte.
 * `loose` cuenta las cajas que están en la percha sin una casilla: sin nivel, o sin columna en un nivel que las tiene.
 */
export function shelfDiagram(layout: ShelfLayout, cells: readonly ShelfCellCount[], pending: readonly ShelfPendingCount[] = []) {
    const rows = Array.from({ length: layout.levels }, (_, index) => layout.levels - index).map(level => {
        const columns = levelColumns(layout, level);
        const inLevel = cells.filter(cell => cell.level === level);
        const cell = (column: number | null, matching: readonly ShelfCellCount[]): DiagramCell => {
            const changes = pending.filter(item => item.level === level && (column == null || item.column === column));
            const adding = changes.reduce((sum, item) => sum + item.adding, 0);
            const leaving = changes.reduce((sum, item) => sum + item.leaving, 0);
            return { level, column, pairs: matching.reduce((sum, item) => sum + item.pairs, 0) + adding - leaving, relocation: matching.reduce((sum, item) => sum + item.relocation, 0), adding, leaving };
        };
        return { level, cells: columns ? Array.from({ length: columns }, (_, index) => cell(index + 1, inLevel.filter(item => item.column === index + 1))) : [cell(null, inLevel)] };
    });
    const total = cells.reduce((sum, cell) => sum + cell.pairs, 0) + pending.reduce((sum, item) => sum + item.adding - item.leaving, 0);
    const placed = rows.reduce((sum, row) => sum + row.cells.reduce((count, cell) => count + cell.pairs, 0), 0);
    return { rows, total, loose: total - placed, relocation: cells.reduce((sum, cell) => sum + cell.relocation, 0) };
}
