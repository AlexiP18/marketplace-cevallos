'use client';

import {useSyncExternalStore} from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(listener: () => void) {
    const media = window.matchMedia(QUERY);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
}

/**
 * Preferencia de movimiento reducido sin desajuste de hidratación (ECOMM-213): el servidor responde `false` y el
 * navegador corrige después, así el primer dibujo coincide.
 */
export function useCalmMotion() {
    return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
