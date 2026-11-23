import {getActiveCustomer} from '@/features/account/customer';
import {SessionPublisher} from './session-store';

/** Publica en el navegador si hay sesión (ECOMM-115). Va dentro de un `Suspense` del encabezado. */
export async function SessionSync() {
    const customer = await getActiveCustomer();
    return <SessionPublisher signedIn={Boolean(customer)}/>;
}
