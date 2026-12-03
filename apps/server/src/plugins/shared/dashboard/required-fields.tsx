import { useSyncExternalStore } from 'react';

/**
 * ECOMM-187: datos obligatorios pendientes de la página abierta. Lo publica quien valida el formulario (en la ficha del
 * producto, `ProductRequiredGuard` del catálogo) y cada bloque, de cualquier plugin, marca su campo si figura aquí.
 * Está vacío hasta que el usuario intenta guardar.
 */
type State = { attempted: boolean; missing: ReadonlySet<string> };
let state: State = { attempted: false, missing: new Set() };
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const empty: State = { attempted: false, missing: new Set() };

export function publishMissingFields(attempted: boolean, keys: readonly string[]) {
    const same = state.attempted === attempted && state.missing.size === keys.length && keys.every(key => state.missing.has(key));
    if (same) return;
    state = { attempted, missing: new Set(attempted ? keys : []) };
    listeners.forEach(listener => listener());
}

export function useMissingFields(): State {
    return useSyncExternalStore(subscribe, () => state, () => empty);
}

/** Asterisco de los datos obligatorios; los lectores de pantalla lo leen como «obligatorio». */
export function RequiredMark() {
    return <><span className="text-destructive" aria-hidden="true"> *</span><span className="sr-only"> (obligatorio)</span></>;
}

/** Mensaje bajo un campo obligatorio vacío, solo después de intentar guardar. */
export function MissingHint({ id, show, children }: { id?: string; show: boolean; children: string }) {
    return show ? <p id={id} className="mt-1 text-xs text-destructive">{children}</p> : null;
}
