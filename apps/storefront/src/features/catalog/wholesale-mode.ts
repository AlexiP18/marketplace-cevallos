'use client';

import {useEffect, useSyncExternalStore} from 'react';

/**
 * ¿Está en pantalla el catálogo de Mayorista B2B? (ECOMM-117). Lo publica el propio catálogo al montarse; el buscador
 * del encabezado lo lee para buscar en B2B y cambiar de color. No basta con `?modo=b2b` en la URL: sin RUC, esa
 * dirección muestra el inicio al detal con un aviso.
 */
let active = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const publish = (value: boolean) => { active = value; listeners.forEach(listener => listener()); };

export function useWholesaleCatalogActive() {
    return useSyncExternalStore(subscribe, () => active, () => false);
}

export function useMarkWholesaleCatalog() {
    useEffect(() => { publish(true); return () => publish(false); }, []);
}
