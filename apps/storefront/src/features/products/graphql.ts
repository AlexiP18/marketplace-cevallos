import {graphql} from '@/platform/vendure/graphql';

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

/** ECOMM-171: disponibilidad al momento; la ficha guarda el resto del producto en caché por horas. */
export const GetProductStockQuery = graphql(`
    query GetProductStock($slug: String!) {
        product(slug: $slug) {
            variants {
                id
                stockLevel
            }
        }
    }
`);

export const FeaturedProductsQuery = graphql(`
    query FeaturedProducts($input: SearchInput!) {
        search(input: $input) {
            items { ...ProductCard }
        }
    }
`, [ProductCardFragment]);
