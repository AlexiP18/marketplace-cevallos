import {graphql} from '@/platform/vendure/graphql';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';

export const ProductCardFragment = graphql(`
    fragment ProductCard on SearchResult {
        productId
        productName
        slug
        productAsset {
            id
            preview
        }
        priceWithTax {
            __typename
            ... on PriceRange {
                min
                max
            }
            ... on SinglePrice {
                value
            }
        }
        currencyCode
        inStock
    }
`);

export const GetProductDetailQuery = graphql(`
    query GetProductDetail($slug: String!) {
        product(slug: $slug) {
            id
            name
            description
            slug
            assets {
                id
                preview
                source
            }
            variants {
                id
                name
                sku
                priceWithTax
                stockLevel
                options {
                    id
                    code
                    name
                    groupId
                    group {
                        id
                        code
                        name
                    }
                }
            }
            optionGroups {
                id
                code
                name
                options {
                    id
                    code
                    name
                }
            }
            collections {
                id
                name
                slug
                parent {
                    id
                }
            }
        }
    }
`);

/**
 * ECOMM-171: disponibilidad al momento; la ficha guarda el resto del producto en caché por horas. ECOMM-225: también los
 * pares que se pueden comprar (`saleableQuantity`, campo propio de la Shop API que el esquema de ejemplo no tiene).
 */
export const GetProductStockQuery = parse(`
    query GetProductStock($slug: String!) {
        product(slug: $slug) {
            variants {
                id
                stockLevel
                saleableQuantity
            }
        }
    }
`) as unknown as TadaDocumentNode<{product: {variants: Array<{id: string; stockLevel: string; saleableQuantity: number}>} | null}, {slug: string}>;

export const FeaturedProductsQuery = graphql(`
    query FeaturedProducts($input: SearchInput!) {
        search(input: $input) {
            items { ...ProductCard }
        }
    }
`, [ProductCardFragment]);

/** Modelos para las etiquetas de caja de «Ingresar» (ECOMM-245). */
export const ShelfModelsQuery = graphql(`
    query ShelfModels($input: SearchInput!) {
        search(input: $input) {
            items {
                productId
                productName
                productAsset {
                    id
                    preview
                }
            }
        }
    }
`);
