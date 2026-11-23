'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {revalidatePath} from 'next/cache';
import {getLocale} from 'next-intl/server';
import {mutate, query} from '@/platform/vendure/api';

/** ECOMM-118: opciones de envío del carrito según la dirección, el peso y los transportistas de cada taller. */
export type ShippingOption = {carrierId: string; name: string; service: string; days: string; price: number; consolidatorChannelId: string; consolidator: string};
export type ShippingQuote = {
    mode: 'PER_WORKSHOP' | 'COMMUNITY';
    hasDestination: boolean;
    groups: Array<{channelId: string; workshop: string; communityShipping: boolean; weightKg: number; zone: string | null; zoneLabel: string; options: ShippingOption[]}>;
    community: {weightKg: number; options: ShippingOption[]} | null;
    selected: {community: boolean; choices: Array<{channelId: string; carrierId: string}>} | null;
};
export type ShippingChoices = {community: boolean; choices: Array<{channelId: string; carrierId: string}>};

const fields = `mode hasDestination
    groups { channelId workshop communityShipping weightKg zone zoneLabel options { carrierId name service days price consolidatorChannelId consolidator } }
    community { weightKg options { carrierId name service days price consolidatorChannelId consolidator } }
    selected { community choices { channelId carrierId } }`;
const quoteQuery = parse(`query MarketplaceShippingOptions { marketplaceShippingOptions { ${fields} } }`) as unknown as TadaDocumentNode<{marketplaceShippingOptions: ShippingQuote | null}, Record<string, never>>;
const chooseMutation = parse(`mutation SetMarketplaceShipping($input: MarketplaceShippingInput!) { setMarketplaceShipping(input: $input) { ${fields} } }`) as unknown as TadaDocumentNode<{setMarketplaceShipping: ShippingQuote}, {input: ShippingChoices}>;

export async function getShippingQuote(): Promise<ShippingQuote | null> {
    return (await query(quoteQuery, {}, {useAuthToken: true, fetch: {cache: 'no-store'}})).data.marketplaceShippingOptions;
}

/** El servidor valida las elecciones y calcula el costo; aquí solo se envían. */
export async function chooseShipping(input: ShippingChoices): Promise<ShippingQuote> {
    const result = await mutate(chooseMutation, {input}, {useAuthToken: true});
    const locale = await getLocale();
    revalidatePath(`/${locale}/checkout`);
    return result.data.setMarketplaceShipping;
}
