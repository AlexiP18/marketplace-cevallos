import {getActiveCustomer} from '@/features/account/customer';
import {SessionPublisher} from './session-store';

/** Publica en el navegador si hay sesión y de qué cliente (ECOMM-115, ECOMM-140). Va dentro de un `Suspense` del encabezado. */
export async function SessionSync() {
    const customer = await getActiveCustomer();
    return <SessionPublisher customerId={customer?.id ?? null}/>;
}
