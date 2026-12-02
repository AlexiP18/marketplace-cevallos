'use client';

import {useCallback} from 'react';
import {unstable_isUnrecognizedActionError} from 'next/navigation';

/**
 * ECOMM-106: tras un despliegue, una pestaña abierta antes conserva el código del build anterior y llama acciones de
 * servidor cuyo identificador ya no existe («Server Action … was not found on the server»). Recargar la página carga
 * la versión nueva; se avisa al comprador para que repita la acción.
 */
const RELOAD_KEY = 'calzarte-version-reload';
/** Si ya se recargó hace menos de este tiempo, no se vuelve a recargar (evita bucles si el error persiste). */
const RELOAD_WINDOW_MS = 30_000;

export function isStaleDeploymentError(error: unknown): boolean {
    return unstable_isUnrecognizedActionError(error);
}

/** Marca en `window.name` cuando no hay sessionStorage: también sobrevive a la recarga de la misma pestaña. */
const NAME_MARK = /calzarte-version-reload:(\d+)/;

/** La marca más reciente de las dos: sessionStorage puede leerse pero no aceptar escrituras (QuotaExceededError). */
function lastReload(): number {
    let fromStorage = 0;
    try {
        fromStorage = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
    } catch {
        // Sin sessionStorage: solo cuenta la marca de window.name.
    }
    const fromName = Number(NAME_MARK.exec(window.name || '')?.[1] || 0);
    return Math.max(fromStorage, fromName);
}

function markReload(now: number) {
    try {
        window.sessionStorage.setItem(RELOAD_KEY, String(now));
    } catch {
        // Sin sessionStorage (modo privado estricto): se conserva el resto de window.name y se reemplaza la marca.
        const rest = (window.name || '').replace(NAME_MARK, '').trim();
        window.name = `${rest} calzarte-version-reload:${now}`.trim();
    }
}

/** Recarga la página una sola vez en la ventana de tiempo; devuelve false si no recargó. */
export function reloadForNewVersion(): boolean {
    const now = Date.now();
    if (now - lastReload() < RELOAD_WINDOW_MS) return false;
    markReload(now);
    window.location.reload();
    return true;
}

/** ECOMM-181: pide a `StaleDeploymentGuard` abrir el modal de versión nueva (antes era una alerta del navegador). */
export const NEW_VERSION_EVENT = 'calzarte:new-version';

/** Avisa de la versión nueva; devuelve false si se acaba de recargar. Sin nadie que muestre el modal, recarga. */
export function announceNewVersion(): boolean {
    if (Date.now() - lastReload() < RELOAD_WINDOW_MS) return false;
    const shown = !window.dispatchEvent(new Event(NEW_VERSION_EVENT, {cancelable: true}));
    return shown || reloadForNewVersion();
}

/** Para los `catch` de los formularios: `if (handleStale(error)) return;` */
export function useStaleDeploymentHandler() {
    return useCallback((error: unknown) => isStaleDeploymentError(error) && announceNewVersion(), []);
}
