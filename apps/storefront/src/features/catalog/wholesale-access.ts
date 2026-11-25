import {getActiveCustomer} from '@/features/account/customer';
import {getCustomerContact} from '@/features/account/identity';
import {validateEcuadorId} from '@/lib/ecuador-id';
import {hasRegisteredRuc} from './wholesale-rules.mjs';

export type WholesaleAccess = 'allowed' | 'signed-out' | 'no-ruc';

/**
 * Mayorista B2B solo se muestra a clientes con un RUC válido registrado en su cuenta (ECOMM-117). Se decide en el
 * servidor con los datos de Vendure; si no se pueden leer, no se muestra.
 */
export async function wholesaleAccess(): Promise<WholesaleAccess> {
    if (!(await getActiveCustomer())) return 'signed-out';
    try {
        const identification = (await getCustomerContact())?.identificacion ?? '';
        return hasRegisteredRuc(identification, validateEcuadorId) ? 'allowed' : 'no-ruc';
    } catch {
        return 'no-ruc';
    }
}
