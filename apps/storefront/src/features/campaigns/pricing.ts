/** ECOMM-235: cálculo puro de las campañas en la tienda; lo usan componentes del servidor y del cliente. */
import type {ActiveCampaign} from './data';

/** Descuento de la campaña de un taller, para las tarjetas de producto. */
export interface CardCampaign {
    name: string;
    percent: number;
}

/** Descuento de campaña por taller (slug). Con dos campañas para el mismo taller, la de mayor descuento. */
export function campaignsByWorkshop(campaigns: ActiveCampaign[]): Record<string, CardCampaign> {
    const result: Record<string, CardCampaign> = {};
    for (const campaign of campaigns) {
        if (!campaign.percent) continue;
        for (const workshop of campaign.workshops) {
            if (!result[workshop.slug] || result[workshop.slug].percent < campaign.percent) result[workshop.slug] = {name: campaign.name, percent: campaign.percent};
        }
    }
    return result;
}

/**
 * Precio con el descuento de la campaña, redondeado al centavo como el carrito: Vendure redondea el descuento negativo
 * con `Math.round`, así medio centavo queda a favor del precio ($71,50 con 15 % da $60,78, no $60,77).
 */
export function campaignPrice(value: number, percent: number): number {
    return value + Math.round(-value * percent / 100);
}
