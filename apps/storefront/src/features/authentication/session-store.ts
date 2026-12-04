'use client';

import {useEffect, useSyncExternalStore} from 'react';

/**
 * ECOMM-115: si hay un cliente con sesión, para los componentes del encabezado que viven en el navegador (favoritos,
 * carrito lateral y menú móvil). Lo publica `SessionSync`, un componente de servidor del encabezado que se vuelve a
 * dibujar al iniciar o cerrar sesión. Es solo para la interfaz: el servidor sigue exigiendo sesión para comprar.
 *
 * ECOMM-140: también publica el ID del cliente, para guardar los favoritos de cada cuenta por separado en el mismo
 * navegador. `undefined` mientras no se sabe (primer dibujo); los componentes lo tratan como «sin sesión».
 */
let customer: string | null | undefined;
const listeners = new Set<() => void>();

export function subscribeSession(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

/** ID del cliente con sesión, `null` sin sesión, `undefined` mientras no se sabe. */
export function getSessionCustomer() {
    return customer;
}

export function publishSession(customerId: string | null) {
    if (customer === customerId) return;
    customer = customerId;
    listeners.forEach(listener => listener());
}

export function useSignedIn() {
    return useSyncExternalStore(subscribeSession, () => customer === undefined ? null : customer !== null, () => null);
}

export function SessionPublisher({customerId}: {customerId: string | null}) {
    useEffect(() => { publishSession(customerId); }, [customerId]);
    return null;
}
