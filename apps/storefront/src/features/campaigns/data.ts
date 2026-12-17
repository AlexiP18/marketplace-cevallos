import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';

/** Campaña de temporada vigente con talleres sumados (ECOMM-235). Los montos van en centavos. */
export interface ActiveCampaign {
    id: string;
    name: string;
    percent: number | null;
    freeShippingMinimum: number | null;
    /** Fin exclusivo: la campaña termina al empezar este instante. */
    endsAt: string;
    workshops: Array<{slug: string; name: string}>;
}

// La introspección base de Vendure no incluye las extensiones del plugin de campañas.
const ActiveCampaignsQuery = parse(`query ActiveSeasonCampaigns {
    activeSeasonCampaigns { id name percent freeShippingMinimum endsAt workshops { slug name } }
}`) as TadaDocumentNode<{activeSeasonCampaigns: ActiveCampaign[]}, Record<string, never>>;

/**
 * Campañas vigentes, en una sola consulta para toda la página. Si la API no responde, la tienda se muestra sin
 * campañas: el carrito igual aplica el descuento, porque lo calcula el servidor.
 */
export async function getActiveCampaigns(): Promise<ActiveCampaign[]> {
    'use cache';
    cacheLife('minutes');
    cacheTag('campaigns');
    try {
        return (await query(ActiveCampaignsQuery, {})).data.activeSeasonCampaigns;
    } catch (error) {
        console.error('Campañas no disponibles:', error instanceof Error ? error.message : String(error));
        return [];
    }
}
