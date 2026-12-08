/** ECOMM-199: deshacer y rehacer del editor de etiquetas. Módulo puro, sin React. */
export type History<T> = { past: T[]; present: T; future: T[] };

export const HISTORY_LIMIT = 100;

export function createHistory<T>(present: T): History<T> {
    return { past: [], present, future: [] };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Registra un estado nuevo. Con `merge` reemplaza el actual sin crear un paso (los cambios seguidos de un mismo campo,
 * como escribir una medida, se deshacen de una vez). Un cambio descarta lo que se podía rehacer.
 */
export function recordHistory<T>(history: History<T>, next: T, merge = false): History<T> {
    if (same(history.present, next)) return history;
    const past = merge && history.past.length ? history.past : [...history.past, history.present].slice(-HISTORY_LIMIT);
    return { past, present: next, future: [] };
}

export function undoHistory<T>(history: History<T>): History<T> {
    if (!history.past.length) return history;
    return { past: history.past.slice(0, -1), present: history.past[history.past.length - 1], future: [history.present, ...history.future] };
}

export function redoHistory<T>(history: History<T>): History<T> {
    if (!history.future.length) return history;
    return { past: [...history.past, history.present], present: history.future[0], future: history.future.slice(1) };
}
