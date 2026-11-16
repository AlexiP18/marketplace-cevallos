'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {mutate, query} from '@/platform/vendure/api';
import {validateEcuadorId} from '@/lib/ecuador-id';

/**
 * Celular y cédula/RUC del cliente (ECOMM-82). El esquema tipado de la tienda no tiene los campos personalizados del
 * cliente, por eso se piden con `parse`. Lo usan la cuenta y la compra mayorista del catálogo.
 */
export interface CustomerContact {
    phoneNumber: string;
    identificacion: string;
}

const contactQuery = parse('query CustomerContact { activeCustomer { id phoneNumber customFields { identificacion } } }') as unknown as TadaDocumentNode<{
    activeCustomer: {id: string; phoneNumber: string | null; customFields: {identificacion: string | null} | null} | null;
}, Record<string, never>>;

const updateIdentification = parse('mutation SaveIdentification($value: String) { updateCustomer(input: {customFields: {identificacion: $value}}) { id customFields { identificacion } } }') as unknown as TadaDocumentNode<{
    updateCustomer: {id: string; customFields: {identificacion: string | null} | null};
}, {value: string | null}>;

export async function getCustomerContact(): Promise<CustomerContact | null> {
    const customer = (await query(contactQuery, {}, {useAuthToken: true, fetch: {cache: 'no-store'}})).data.activeCustomer;
    return customer ? {phoneNumber: customer.phoneNumber ?? '', identificacion: customer.customFields?.identificacion ?? ''} : null;
}

/** Guarda la cédula o el RUC desde la compra mayorista. El servidor repite la validación. */
export async function saveCustomerIdentification(value: string): Promise<{ok: true; identificacion: string} | {ok: false; error: string}> {
    const checked = validateEcuadorId(value);
    if (!checked.valid) return {ok: false, error: checked.error};
    try {
        const saved = (await mutate(updateIdentification, {value: checked.value}, {useAuthToken: true})).data.updateCustomer;
        return {ok: true, identificacion: saved.customFields?.identificacion ?? checked.value};
    } catch (error) {
        return {ok: false, error: error instanceof Error ? error.message : 'unexpected'};
    }
}
