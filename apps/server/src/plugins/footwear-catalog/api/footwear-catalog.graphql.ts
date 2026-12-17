import gql from 'graphql-tag';

/** Filtros compartidos por las API de tienda y administración. */
export const footwearFiltersSchema = gql`
    "tallas y suelas: varios valores a la vez; basta con que la variante tenga uno (ECOMM-81, ECOMM-117)."
    input FootwearAttributeFilterInput { talla: String tallas: [String!] color: String capellada: String suela: String suelas: [String!] horma: String @deprecated(reason: "ECOMM-109: la horma se quitó del producto; se ignora.") estilo: String }
    extend input SearchInput { footwear: FootwearAttributeFilterInput workshop: String }
    "Color que registraron los talleres (ECOMM-80): value es el que filtra, name el nombre más usado y hex el código más usado."
    type FootwearColorSwatch { value: String! name: String! hex: String }
    type FootwearFilterValues { talla: [String!]! color: [String!]! capellada: [String!]! suela: [String!]! horma: [String!]! @deprecated(reason: "ECOMM-109: siempre vacío; se quitará cuando ninguna tienda lo pida.") colors: [FootwearColorSwatch!]! estilos: [String!]! }
`;

/** ECOMM-186: estilos, suelas, capelladas y rangos de talla propios del taller activo. */
export const workshopVocabularyAdminSchema = gql`
    enum WorkshopCatalogValueKind { ESTILO SUELA CAPELLADA RANGO_TALLA COLOR }
    "Valor propio del taller. Un rango de talla con el código de uno común guarda el desde/hasta que el taller le dio. ECOMM-187: una fila con el código de un valor común guarda también si el taller lo ocultó (hidden) o lo eliminó (removed)."
    type WorkshopCatalogValue { id: ID! kind: WorkshopCatalogValueKind! value: String! label: String! sizeFrom: Int sizeTo: Int hidden: Boolean! removed: Boolean! "ECOMM-195: HEX de un color propio de la paleta." colorCode: String }
    "value solo se usa para ajustar el desde/hasta de un rango común (Pequeno_21_26, Mediano_27_36, Grande_37_45)."
    input SaveWorkshopCatalogValueInput { id: ID kind: WorkshopCatalogValueKind! value: String label: String! sizeFrom: Int sizeTo: Int "ECOMM-195: obligatorio para un color: HEX, rgb() o cmyk()." colorCode: String }
    "ECOMM-208: IVA del almacén. ratePercent es la tasa de la categoría por defecto en la zona de impuestos del canal; pricesIncludeTax dice si el precio de la variante se guarda con IVA."
    type FootwearPriceTax { ratePercent: Float! pricesIncludeTax: Boolean! categoryName: String }
    type FootwearVariantGridStock { stockLocationId: ID! stockOnHand: Int! stockAllocated: Int! }
    "ECOMM-212: variante de la tabla de combinaciones: sus opciones, sus tonos HEX y su stock por ubicación del canal."
    type FootwearVariantGridItem { id: ID! sku: String! optionIds: [ID!]! colorCodes: [String!]! stockLevels: [FootwearVariantGridStock!]! }
    "ECOMM-219: almacenes y variantes que usan la tasa del IVA."
    type FootwearPriceTaxUsage { warehouses: Int! variants: Int! }
    "recalculatePrices: mantiene el precio sin IVA de cada variante y pasa su PVP a la tasa nueva. Con false, el PVP no cambia."
    input UpdateFootwearPriceTaxInput { ratePercent: Float! recalculatePrices: Boolean! }
    type FootwearProductCodeConflict { id: ID! name: String! }
    "ECOMM-220: combinaciones elegidas para un producto. Una lista nula son todas las opciones de la ficha, también las que se agreguen después; excluded son filas color|capellada|suela que se quitaron de la tabla."
    type FootwearCombinationChoice { colors: [ID!] uppers: [ID!] soles: [ID!] ranges: [String!] excluded: [String!]! }
    input SaveFootwearCombinationChoiceInput { productId: ID! colors: [ID!] uppers: [ID!] soles: [ID!] ranges: [String!] excluded: [String!]! }
    "ECOMM-239: un cambio de precio de variante, en centavos, en el canal activo."
    type FootwearVariantPriceChange { variantId: ID! sku: String! current: Int! next: Int! }
    "ECOMM-239: variantes que cambian de precio al aplicar la tabla de precios de la ficha; skipped son las que no tienen talla, capellada o suela reconocible, o cuya talla está fuera de los rangos del producto."
    type FootwearVariantPricePreview { changed: Int! unchanged: Int! skipped: Int! examples: [FootwearVariantPriceChange!]! }
    extend type Query {
        "ECOMM-239: cuántas variantes cambiarían de precio con los datos guardados del producto. No cambia nada."
        footwearVariantPricePreview(productId: ID!): FootwearVariantPricePreview!
        "Nula si el almacén todavía no elige."
        footwearCombinationChoice(productId: ID!): FootwearCombinationChoice
        workshopCatalogValues: [WorkshopCatalogValue!]!
        footwearPriceTax: FootwearPriceTax!
        footwearPriceTaxUsage: FootwearPriceTaxUsage!
        footwearVariantGrid(productId: ID!): [FootwearVariantGridItem!]!
        "ECOMM-219: producto del almacén que ya usa ese código, sin distinguir mayúsculas ni espacios de más."
        footwearProductCodeConflict(code: String!, productId: ID): FootwearProductCodeConflict
    }
    extend type Mutation {
        "ECOMM-239: pone en cada variante del producto el precio de la tabla (manual o sugerido) con los datos guardados."
        applyFootwearVariantPrices(productId: ID!): FootwearVariantPricePreview!
        "ECOMM-220: guarda la elección; no crea ni elimina variantes."
        saveFootwearCombinationChoice(input: SaveFootwearCombinationChoiceInput!): FootwearCombinationChoice!
        "ECOMM-219: cambia el IVA de todos los almacenes."
        updateFootwearPriceTax(input: UpdateFootwearPriceTaxInput!): FootwearPriceTax!
        saveWorkshopCatalogValue(input: SaveWorkshopCatalogValueInput!): WorkshopCatalogValue!
        "Quita un valor propio, o devuelve un valor común a su estado original (visible y con su desde/hasta). Un valor propio en uso en algún producto del taller o en sus variantes no se puede quitar."
        deleteWorkshopCatalogValue(id: ID!): Boolean!
        "ECOMM-187: muestra u oculta un valor, común o propio, en las listas del taller."
        setWorkshopCatalogValueHidden(kind: WorkshopCatalogValueKind!, value: String!, hidden: Boolean!): WorkshopCatalogValue!
        "ECOMM-187: elimina un valor común solo para el taller. Se rechaza si algún producto del taller o sus variantes lo usan."
        removeCommonWorkshopCatalogValue(kind: WorkshopCatalogValueKind!, value: String!): WorkshopCatalogValue!
    }
`;

/** Catálogo público de calzado: el contrato es tipado y sustituye al antiguo escalar JSON. */
export const footwearShopSchema = gql`
    type CalzarteCatalogItem {
        id: ID!
        productId: ID!
        sku: String!
        name: String!
        slug: String!
        image: String
        priceWithTax: Money!
        currency: String!
        stockAvailable: Int
        channelCode: String!
        workshop: String!
        municipalVerified: Boolean!
        size: String
        lengthMm: Int
        color: String
        material: String
        sole: String
        shelves: [String!]!
    }
    type CalzarteWorkshop { code: String! name: String! }
    type CalzarteCatalog {
        "Todas las variantes de los modelos de la página (ECOMM-98: take y skip cuentan modelos)."
        items: [CalzarteCatalogItem!]!
        "Variantes de todos los modelos que cumplen los filtros."
        totalItems: Int!
        "Modelos que cumplen los filtros; la paginación se calcula con este total."
        totalModels: Int!
        workshops: [CalzarteWorkshop!]!
        filters: FootwearFilterValues!
        elapsedMs: Int!
    }
    extend type Query {
        "Valores de los filtros de calzado; con collectionSlug o workshop, solo los de esa categoría o taller."
        footwearFilterValues(collectionSlug: String, workshop: String): FootwearFilterValues!
        calzarteCatalog(input: SearchInput!): CalzarteCatalog!
    }
    extend type ProductVariant {
        "ECOMM-225: pares que se pueden comprar ahora (existencias menos reservas), de 0 a 99. Sin control de inventario, 99."
        saleableQuantity: Int!
    }
`;

/** Esquema completo de la API de tienda (Vendure admite un único documento por extensión). */
export const footwearShopApiSchema = gql`
    ${footwearFiltersSchema}
    ${footwearShopSchema}
`;
