import {graphql} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';

export const GetTopCollectionsQuery = graphql(`
    query GetTopCollections {
        collections(options: { filter: { parentId: { eq: "1" } } }) {
            items {
                id
                name
                slug
                children {
                    id
                    name
                    slug
                }
            }
        }
    }
`);

export const GetCollectionProductsQuery = graphql(`
    query GetCollectionProducts($slug: String!, $input: SearchInput!) {
        collection(slug: $slug) {
            id
            name
            slug
            description
            featuredAsset {
                id
                preview
            }
        }
        search(input: $input) {
            totalItems
            items {
                ...ProductCard
            }
        }
    }
`, [ProductCardFragment]);

/** Encabezado de la categoría (ECOMM-88): su categoría principal, cuántos modelos tiene, una foto y el precio más bajo. */
export const CollectionHeroQuery = graphql(`
    query CollectionHero($slug: String!, $sample: SearchInput!, $cheapest: SearchInput!) {
        collection(slug: $slug) {
            id
            name
            slug
            description
            parent {
                id
                name
                slug
            }
        }
        sample: search(input: $sample) {
            totalItems
            items {
                productId
                productAsset {
                    id
                    preview
                }
            }
        }
        cheapest: search(input: $cheapest) {
            items {
                currencyCode
                priceWithTax {
                    __typename
                    ... on PriceRange {
                        min
                    }
                    ... on SinglePrice {
                        value
                    }
                }
            }
        }
    }
`);

/** Percha del encabezado (ECOMM-245): los modelos de una categoría con sus colecciones, para elegir uno por estilo. */
export const CollectionRackQuery = graphql(`
    query CollectionRack($slug: String!, $models: SearchInput!) {
        collection(slug: $slug) {
            id
            name
            slug
            children {
                id
                name
                slug
            }
        }
        search(input: $models) {
            items {
                productId
                productName
                collectionIds
                productAsset {
                    id
                    preview
                }
            }
            collections {
                collection {
                    id
                    slug
                }
                count
            }
        }
    }
`);
