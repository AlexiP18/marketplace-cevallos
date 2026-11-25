'use client';

import {useEffect, useSyncExternalStore} from 'react';

/**
 * ECOMM-115: si hay un cliente con sesión, para los componentes del encabezado que viven en el navegador (favoritos,
 * carrito lateral y menú móvil). Lo publica `SessionSync`, un componente de servidor del encabezado que se vuelve a
 * dibujar al iniciar o cerrar sesión. Es solo para la interfaz: el servidor sigue exigiendo sesión para comprar.
 *
 * `null` mientras no se sabe (primer dibujo); los componentes lo tratan como «sin sesión».
 */
let signedIn: boolean | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function publishSession(value: boolean) {
    if (signedIn === value) return;
    signedIn = value;
    listeners.forEach(listener => listener());
}

export function useSignedIn() {
    return useSyncExternalStore(subscribe, () => signedIn, () => null);
}

export function SessionPublisher({signedIn: value}: {signedIn: boolean}) {
    useEffect(() => { publishSession(value); }, [value]);
    return null;
}
