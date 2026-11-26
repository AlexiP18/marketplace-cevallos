'use server';

import { headers } from 'next/headers';
import { RegisterSellerInput, RegisterSellerResult } from './types';
import { REGISTER_SELLER_MUTATION } from './graphql';

const VENDURE_SHOP_API_URL =
    process.env.VENDURE_SHOP_API_URL ||
    process.env.NEXT_PUBLIC_VENDURE_SHOP_API_URL ||
    'http://localhost:3000/shop-api';
const VENDURE_CHANNEL_TOKEN =
    process.env.VENDURE_CHANNEL_TOKEN ||
    process.env.NEXT_PUBLIC_VENDURE_CHANNEL_TOKEN ||
    '__default_channel__';

/**
 * ECOMM-134: la tienda llama a la API desde su servidor. Para que la evidencia del consentimiento (y el límite de
 * intentos) registre al solicitante y no al servidor de la tienda, se reenvían su IP y su navegador. La API confía en
 * un solo proxy (`trustProxy: 1`) y toma la última IP de la cadena; aquí se envía solo la que agregó nginx.
 */
async function clientHeaders(): Promise<Record<string, string>> {
    const incoming = await headers();
    const forwarded = incoming.get('x-forwarded-for')?.split(',').map(part => part.trim()).filter(Boolean).at(-1);
    const agent = incoming.get('user-agent');
    return {
        ...(forwarded ? { 'X-Forwarded-For': forwarded } : {}),
        ...(agent ? { 'User-Agent': agent.slice(0, 500) } : {}),
    };
}

async function shopApi(query: string, variables: Record<string, unknown>) {
    return fetch(VENDURE_SHOP_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Apollo-Require-Preflight': 'true',
            'vendure-token': VENDURE_CHANNEL_TOKEN,
            ...(await clientHeaders()),
        },
        body: JSON.stringify({ query, variables }),
        cache: 'no-store',
    });
}

/**
 * ECOMM-136: true si el N.° de calificación artesanal JNDA ya es de otro taller, para avisarlo al pasar del paso 2. Si la
 * consulta falla no se bloquea: el registro vuelve a comprobarlo.
 */
export async function jndaTaken(value: string): Promise<boolean> {
    if (!value.trim()) return false;
    try {
        const response = await shopApi('query($value:String!){sellerJndaAvailable(value:$value)}', { value: value.trim().slice(0, 40) });
        const json = await response.json();
        return json?.data?.sellerJndaAvailable === false;
    } catch {
        return false;
    }
}

/**
 * ECOMM-134: cuentas (índice 0 principal, 1 secundaria) que ya son de otro taller, para avisarlo en el paso 4 antes de
 * los documentos legales. Si la consulta falla no se bloquea: el registro vuelve a comprobarlo.
 */
export async function takenBankAccounts(accounts: Array<{ bankName: string; accountNumber: string } | null>): Promise<number[]> {
    const taken: number[] = [];
    for (const [index, account] of accounts.entries()) {
        if (!account?.bankName.trim() || !account.accountNumber.trim()) continue;
        try {
            const response = await shopApi('query($bankName:String!,$accountNumber:String!){sellerBankAccountAvailable(bankName:$bankName,accountNumber:$accountNumber)}', { bankName: account.bankName.trim(), accountNumber: account.accountNumber.trim() });
            const json = await response.json();
            if (json?.data?.sellerBankAccountAvailable === false) taken.push(index);
        } catch {
            // Sin respuesta, decide el registro.
        }
    }
    return taken;
}

export async function registerSellerAction(input: RegisterSellerInput): Promise<RegisterSellerResult> {
    try {
        const response = await fetch(VENDURE_SHOP_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Apollo-Require-Preflight': 'true',
                'vendure-token': VENDURE_CHANNEL_TOKEN,
                ...(await clientHeaders()),
            },
            body: JSON.stringify({
                query: REGISTER_SELLER_MUTATION,
                variables: { input },
            }),
            cache: 'no-store',
        });

        if (!response.ok) {
            const text = await response.text();
            return {
                success: false,
                message: `Error de servidor HTTP (${response.status}): ${text.substring(0, 100)}`,
                error: `Error al conectar con la plataforma (${response.status}).`,
            };
        }

        const json = await response.json();

        if (json.errors && json.errors.length > 0) {
            const errorMsg = json.errors.map((e: { message: string }) => e.message).join(', ');
            return {
                success: false,
                message: errorMsg,
                error: errorMsg,
            };
        }

        const result = json.data?.registerSeller;
        if (!result) {
            return {
                success: false,
                message: 'No se obtuvo respuesta de registro.',
                error: 'No se recibió respuesta válida del servidor.',
            };
        }

        return {
            success: result.success,
            message: result.message,
            profile: result.profile,
        };
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Error inesperado al conectar con el servidor.';
        return {
            success: false,
            message,
            error: message,
        };
    }
}
