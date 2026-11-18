'use client';

import {useTranslations} from 'next-intl';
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

/** Recarga la página una sola vez en la ventana de tiempo; devuelve false si no recargó. */
export function reloadForNewVersion(notice?: string): boolean {
    try {
        const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
        if (Date.now() - last < RELOAD_WINDOW_MS) return false;
        window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
        // Sin sessionStorage (modo privado estricto): se recarga igualmente.
    }
    if (notice) window.alert(notice);
    window.location.reload();
    return true;
}

/** Para los `catch` de los formularios: `if (handleStale(error)) return;` */
export function useStaleDeploymentHandler() {
    const t = useTranslations('Errors');
    return useCallback((error: unknown) => isStaleDeploymentError(error) && reloadForNewVersion(t('newVersion')), [t]);
}
