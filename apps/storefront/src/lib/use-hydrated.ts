'use client';

import {useSyncExternalStore} from 'react';

const subscribe = () => () => {};

/**
 * `false` en el servidor y en el primer dibujo del navegador; `true` después (ECOMM-213). Sirve para datos que el
 * encabezado pudo dejar en caché antes de que se hidrate la página: usarlos de entrada no coincide con el HTML.
 */
export function useHydrated() {
    return useSyncExternalStore(subscribe, () => true, () => false);
}
