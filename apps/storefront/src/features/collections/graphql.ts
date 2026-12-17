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

/** Encabezado de la categoría (ECOMM-88): subcategorías, conteo, fotos de muestra y el precio más bajo. */
export const CollectionHeroQuery = graphql(`
    query CollectionHero($slug: String!, $sample: SearchInput!, $cheapest: SearchInput!) {
        collection(slug: $slug) {
            id
            name
            slug
            description
            children {
                id
                name
                slug
            }
        }
        sample: search(input: $sample) {
            totalItems
            items {
                productId
                productName
                slug
                currencyCode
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
            }
            collections {
                collection {
                    id
                    slug
                }
                count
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
