import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import type {OptionColor} from './option-visuals';

// El esquema tipado de la tienda viene de la demo de Vendure y no incluye los campos propios de ProductOption.
const ProductOptionColorsQuery = parse(`query StorefrontProductOptionColors($slug: String!) {
    product(slug: $slug) { optionGroups { code options { id customFields { colores { nombre codigo } } } } }
}`) as TadaDocumentNode<{product: {optionGroups: Array<{code: string; options: Array<{id: string; customFields?: {colores?: OptionColor[] | null} | null}>}>} | null}, {slug: string}>;

/** Colores registrados de las opciones de color de un producto, por id de opción (ECOMM-74). Vacío si la API falla. */
export async function getProductOptionColors(slug: string): Promise<Record<string, OptionColor[]>> {
    'use cache';
    cacheLife('hours');
    cacheTag('products');
    cacheTag(`product-options-${slug}`);
    try {
        const product = (await query(ProductOptionColorsQuery, {slug})).data.product;
        return Object.fromEntries((product?.optionGroups ?? []).filter(group => group.code.startsWith('calzado-color'))
            .flatMap(group => group.options).map(option => [option.id, option.customFields?.colores ?? []]));
    } catch (error) {
        console.error('Colores de opciones no disponibles:', error instanceof Error ? error.message : String(error));
        return {};
    }
}
