import { Injectable } from '@nestjs/common';
import { createCollectionIdCountMap, createFacetIdCountMap, getFieldsToSelect, Injector, mapToSearchResult, PLUGIN_INIT_OPTIONS, PostgresSearchStrategy, ProductVariant, RequestContext, RequestContextCacheService, TransactionalConnection, UserInputError, applyLanguageConstraints } from '@vendure/core';
import type { FacetValueFilterInput, SearchInput, SearchResult } from '@vendure/common/lib/generated-types';
import type { DefaultSearchPluginInitOptions } from '@vendure/core/dist/plugin/default-search-plugin/types';
import { SearchIndexItem } from '@vendure/core/dist/plugin/default-search-plugin/entities/search-index-item.entity';
import { FOOTWEAR_ESTILOS } from '../footwear-categories';
import { searchCondition, searchWords } from '../footwear-search-terms';

export const footwearKeys = ['talla', 'color', 'capellada', 'suela'] as const;
/**
 * `tallas` (ECOMM-81) y `suelas` (ECOMM-117) aceptan varios valores: basta con que la variante tenga uno de ellos.
 */
export type FootwearFilters = Partial<Record<typeof footwearKeys[number], string>> & { tallas?: string[] | null; suelas?: string[] | null; estilo?: string | null };
export const MAX_FOOTWEAR_SIZES = 30;
export const MAX_FOOTWEAR_SOLES = 10;
export type FootwearSearchInput = SearchInput & {
    footwear?: FootwearFilters; inStock?: boolean; workshop?: string; publicCatalog?: boolean;
    /** Uso interno (ECOMM-98): limita a estos modelos; el catálogo público pide así todas sus variantes. */
    productIds?: string[];
};
export type FootwearFilterScope = { collectionSlug?: string | null; workshop?: string | null };
export type FootwearColorSwatch = { value: string; name: string; hex: string | null };
function scopeValue(value: string | null | undefined, message: string) {
    if (value == null || value.trim() === '') return null;
    if (typeof value !== 'string' || value.trim().length > 200) throw new UserInputError(message);
    return value.trim();
}
function normalizedFootwearValue(value: unknown) {
    if (typeof value !== 'string' || value.trim().length > 100) throw new UserInputError('Cada filtro de calzado admite hasta 100 caracteres.');
    const accents = 'ÁÉÍÓÚÜÑáéíóúüñ', plain = 'AEIOUUNaeiouun';
    return value.trim().normalize('NFC').replace(/[ÁÉÍÓÚÜÑáéíóúüñ]/g, letter => plain[accents.indexOf(letter)]).toLowerCase();
}
export function normalizedFootwearFilters(input?: FootwearFilters) {
    const result: Record<string, string[]> = {};
    for (const key of footwearKeys) {
        const value = input?.[key];
        if (value == null || value === '') continue;
        const normalized = normalizedFootwearValue(value);
        if (normalized) result[key] = [normalized];
    }
    return result;
}
/**
 * Estilo del producto (ECOMM-90): el campo `estilo` que elige el taller (Zapatillas, Casual…). No está en los atributos
 * de la variante: se compara con el producto. Un valor desconocido no da resultados, sin error.
 */
export function footwearStyle(input?: FootwearFilters): string | null {
    const value = input?.estilo;
    if (value == null || value === '') return null;
    if (typeof value !== 'string' || value.trim().length > 100) throw new UserInputError('Cada filtro de calzado admite hasta 100 caracteres.');
    return value.trim() || null;
}
function requestedList(value: unknown, max: number, label: string) {
    const list = value == null ? [] : value;
    if (!Array.isArray(list)) throw new UserInputError(`Las ${label} deben ser una lista.`);
    if (list.length > max) throw new UserInputError(`Elige hasta ${max} ${label}.`);
    return list.map(normalizedFootwearValue);
}
/**
 * Condiciones de la búsqueda sobre la proyección de cada variante (`fa`, una fila por variante):
 * - `base`: los atributos de valor único (color, capellada…), en una sola contención;
 * - `sizes` y `soles`: una contención por valor, unidas con OR dentro de su grupo.
 *
 * Los grupos se combinan con AND sobre la misma fila, así que todo debe coincidir en una misma variante. Cada `@>` puede
 * usar el índice GIN, y el número de condiciones crece como tallas + suelas (como máximo 1 + 30 + 10), no como su
 * producto (ECOMM-117).
 */
export function footwearConditions(input?: FootwearFilters) {
    const { talla, suela, ...base } = normalizedFootwearFilters(input);
    const sizes = [...new Set([...(talla ?? []), ...requestedList(input?.tallas, MAX_FOOTWEAR_SIZES, 'tallas')].filter(Boolean))];
    const soles = [...new Set([...(suela ?? []), ...requestedList(input?.suelas, MAX_FOOTWEAR_SOLES, 'suelas')].filter(Boolean))];
    return { base: base as Record<string, string[]>, sizes, soles };
}
/** Hay algún filtro de atributos (para decidir si la búsqueda pasa por la proyección). */
export function hasFootwearConditions(input?: FootwearFilters) {
    const { base, sizes, soles } = footwearConditions(input);
    return Object.keys(base).length > 0 || sizes.length > 0 || soles.length > 0;
}
/** SQL y parámetros de las condiciones, para `fa.attributes`. */
export function footwearConditionsSql(input?: FootwearFilters) {
    const { base, sizes, soles } = footwearConditions(input);
    const params: Record<string, string> = { footwearBase: JSON.stringify(base) };
    const clauses = ['fa.attributes @> CAST(:footwearBase AS jsonb)'];
    for (const [key, values] of [['talla', sizes], ['suela', soles]] as const) {
        if (!values.length) continue;
        clauses.push(`(${values.map((value, index) => {
            params[`footwear_${key}_${index}`] = JSON.stringify({ [key]: [value] });
            return `fa.attributes @> CAST(:footwear_${key}_${index} AS jsonb)`;
        }).join(' OR ')})`);
    }
    return { sql: clauses.join(' AND '), params };
}

@Injectable()
export class CatalogAttribute {
    private native = new PostgresSearchStrategy();
    private options: DefaultSearchPluginInitOptions;
    constructor(private connection: TransactionalConnection, private cache: RequestContextCacheService) {}
    async init(injector: Injector) { this.options = injector.get(PLUGIN_INIT_OPTIONS); await this.native.init(injector); }
    /** Con término también se usa esta búsqueda (ECOMM-94): así /search y Mayorista B2B buscan con la misma regla. */
    private filtered(input: FootwearSearchInput) { return hasFootwearConditions(input.footwear) || Boolean(footwearStyle(input.footwear)) || searchWords(input.term).length > 0 || Boolean(input.workshop) || Boolean(input.publicCatalog); }
    private query(ctx: RequestContext, input: FootwearSearchInput, enabledOnly: boolean) {
        const footwear = footwearConditionsSql(input.footwear);
        const qb = this.connection.getRepository(ctx, SearchIndexItem).createQueryBuilder('si')
            .innerJoin('footwear_catalog_attribute', 'fa', 'fa."variantId"=si.productVariantId')
            .innerJoin('product_variant', 'variant', 'variant.id=si.productVariantId AND variant."deletedAt" IS NULL')
            // RNF-03: `si.productId` repite la relación por la variante. Sin esa igualdad PostgreSQL cruzaba cada producto con
            // todas las filas del índice y evaluaba el texto del término en ese producto cruzado (17 × 145 filas por consulta).
            .innerJoin('product', 'product', 'product.id=variant."productId" AND product.id=si.productId AND product."deletedAt" IS NULL')
            .where(`(${footwear.sql})`, footwear.params)
            .andWhere('si.channelId=:channelId', { channelId: ctx.channelId })
            .andWhere('EXISTS(SELECT 1 FROM product_variant_channels_channel vc WHERE vc."productVariantId"=variant.id AND vc."channelId"=:channelId)');
        // ECOMM-182: un solo propietario y activo, en una subconsulta por candidato; con dos, PostgreSQL recorría todas las variantes publicadas.
        if (input.publicCatalog) qb.andWhere(`(SELECT count(*)=1 AND bool_and(owner.status='ACTIVE') FROM product_variant_channels_channel own
            JOIN seller_profile owner ON owner."channelId"=own."channelId" WHERE own."productVariantId"=variant.id)`);
        // ECOMM-189: solo variantes a las que el almacén ya les registró existencias (algún movimiento de stock). Un agotado
        // sigue visible; una variante recién creada, sin ingresos, no.
        if (input.publicCatalog) qb.andWhere(`EXISTS(SELECT 1 FROM stock_movement sm WHERE sm."productVariantId"=variant.id)`);
        const style = footwearStyle(input.footwear);
        if (style) qb.andWhere('product."customFieldsEstilo" = :footwearStyle', { footwearStyle: style });
        if (input.workshop) {
            if (input.workshop.length > 100) throw new UserInputError('Taller inválido.');
            qb.andWhere(`EXISTS(SELECT 1 FROM product_variant_channels_channel own JOIN channel workshop ON workshop.id=own."channelId" JOIN seller_profile sp ON sp."channelId"=workshop.id AND sp.status='ACTIVE' WHERE own."productVariantId"=variant.id AND workshop.code=:workshop)`, {workshop: input.workshop});
        }
        applyLanguageConstraints(qb, ctx.languageCode, ctx.channel.defaultLanguageCode);
        if (enabledOnly) qb.andWhere('si.enabled=true AND variant.enabled=true AND product.enabled=true');
        if (this.options.indexCurrencyCode) qb.andWhere('si.currencyCode=:currencyCode', { currencyCode: ctx.currencyCode });
        if (input.inStock != null && input.publicCatalog) {
            // The search index can lag reservations or omit stock status entirely.
            const available = `(variant."trackInventory" <> 'FALSE'
                AND (variant."trackInventory" <> 'INHERIT' OR coalesce((SELECT gs."trackInventory" FROM global_settings gs ORDER BY gs.id LIMIT 1),true))
                AND coalesce((SELECT sum(sl."stockOnHand"-sl."stockAllocated") FROM stock_level sl
                    JOIN warehouse_shelf sh ON sh."stockLocationId"=sl."stockLocationId" AND sh.active
                    JOIN stock_location_channels_channel lc ON lc."stockLocationId"=sl."stockLocationId" AND lc."channelId"=:channelId
                    WHERE sl."productVariantId"=variant.id ${ctx.channel.code === '__default_channel__' ? '' : 'AND sh."channelId"=:channelId'}),0)
                    > CASE WHEN variant."useGlobalOutOfStockThreshold" THEN coalesce((SELECT gs."outOfStockThreshold" FROM global_settings gs ORDER BY gs.id LIMIT 1),0) ELSE variant."outOfStockThreshold" END)`;
            qb.andWhere(input.inStock ? available : `NOT ${available}`);
        } else if (input.inStock != null) qb.andWhere(input.groupByProduct ? 'si.productInStock=:inStock' : 'si.inStock=:inStock', { inStock: input.inStock });
        if (input.productIds) qb.andWhere(input.productIds.length ? 'si.productId IN (:...catalogProductIds)' : '1=0', { catalogProductIds: input.productIds.map(Number) });
        // ECOMM-94: nombre, variante, SKU, código del modelo, estilo, tipo, género y descripción, sin tildes ni mayúsculas.
        const words = searchWords(input.term);
        if (words.length) {
            const condition = searchCondition(words);
            qb.andWhere(`(${condition.sql})`, condition.params);
        }
        const legacy: FacetValueFilterInput[] = input.facetValueIds?.length
            ? input.facetValueOperator === 'AND' ? input.facetValueIds.map(id => ({ and: String(id) })) : [{ or: input.facetValueIds.map(String) }] : [];
        const filters: FacetValueFilterInput[] = [...legacy, ...(input.facetValueFilters || [])];
        for (const [index, filter] of filters.entries()) {
            if (filter.and && filter.or?.length) throw new UserInputError('Selecciona un filtro de faceta válido.');
            if (filter.and) qb.andWhere(`:facet${index}::varchar=ANY(string_to_array(si.facetValueIds,','))`, { [`facet${index}`]: filter.and });
            else if (filter.or?.length) qb.andWhere(`string_to_array(si.facetValueIds,',') && :facets${index}::text[]`, { [`facets${index}`]: filter.or });
        }
        if (input.collectionId) qb.andWhere(':collectionId::varchar=ANY(string_to_array(si.collectionIds,\',\'))', { collectionId: String(input.collectionId) });
        if (input.collectionSlug) qb.andWhere(':collectionSlug::varchar=ANY(string_to_array(si.collectionSlugs,\',\'))', { collectionSlug: input.collectionSlug });
        for (const [field, values] of [['collectionIds', input.collectionIds || []], ['collectionSlugs', input.collectionSlugs || []]] as const) {
            if (values.length) qb.andWhere(`string_to_array(si.${field},',') && :${field}::text[]`, { [field]: values.map(String) });
        }
        return qb;
    }
    private search(ctx: RequestContext, input: FootwearSearchInput, enabled: boolean) {
        const searches = this.cache.get(ctx, input, () => new Map<string, Promise<any>>());
        const key = JSON.stringify([enabled, input]);
        if (!searches.has(key)) searches.set(key, this.runSearch(ctx, input, enabled));
        return searches.get(key)!;
    }
    private async runSearch(ctx: RequestContext, input: FootwearSearchInput, enabled: boolean) {
        const grouped = Boolean(input.groupByProduct);
        const qb = this.query(ctx, input, enabled).select(getFieldsToSelect(this.options.indexStockStatus, this.options.indexCurrencyCode).map(field => {
            const expression = !grouped || field === 'productId' ? `si.${field}` : ['facetIds','facetValueIds','collectionIds','channelIds'].includes(field) ? `string_agg(si.${field},',')` : ['enabled','inStock','productInStock'].includes(field) ? `bool_or(si.${field})` : `MIN(si.${field})`;
            return `${expression} AS "si_${field}"`;
        }));
        // RNF-03: cada modelo trae cuántas variantes cumplen el filtro; su suma es el total de variantes sin otra búsqueda.
        if (grouped) qb.groupBy('si.productId').addSelect('count(*)', 'variantCount').addSelect('MIN(si.price)', 'minPrice').addSelect('MAX(si.price)', 'maxPrice').addSelect('MIN(si.priceWithTax)', 'minPriceWithTax').addSelect('MAX(si.priceWithTax)', 'maxPriceWithTax');
        const page = this.connection.rawConnection.createQueryBuilder().select('m.*').from('matched', 'm');
        if (input.sort?.name) page.addOrderBy('m."si_productName"', input.sort.name);
        if (input.sort?.price) page.addOrderBy('m."si_price"', input.sort.price);
        const words = searchWords(input.term);
        if (!input.sort && words.length) {
            // Sin orden pedido, primero los productos cuyo nombre contiene más palabras del término.
            const name = grouped ? 'MIN(si.productName)' : 'si.productName';
            qb.addSelect(words.map((_, index) => `CASE WHEN footwear_normalize(${name}) LIKE :searchWord${index} ESCAPE '\\' THEN 1 ELSE 0 END`).join('+'), 'score');
            page.addOrderBy('m.score','DESC');
        }
        page.addOrderBy('m."si_productVariantId"', 'ASC').limit(Math.min(input.productIds ? 2000 : 100, Math.max(1, input.take ?? 12))).offset(Math.max(0, input.skip ?? 0));
        const [sql, parameters] = qb.getQueryAndParameters();
        const [result] = await this.connection.getRepository(ctx, ProductVariant).query(`WITH matched AS MATERIALIZED (${sql}), page AS (${page.getQuery()})
            SELECT (SELECT coalesce(jsonb_agg(page),'[]') FROM page) AS items, count(*) AS total,
                ${grouped ? 'coalesce(sum("variantCount"),0)' : 'count(*)'} AS variants,
                coalesce(jsonb_agg(jsonb_build_object('facetValues',"si_facetValueIds",'collections',"si_collectionIds")),'[]') AS groups
            FROM matched`, parameters);
        return result as { items: any[]; total: string; variants: string; groups: Array<{facetValues: string; collections: string}> };
    }
    async getSearchResults(ctx: RequestContext, input: FootwearSearchInput, enabled: boolean): Promise<SearchResult[]> {
        if (!this.filtered(input)) return this.native.getSearchResults(ctx, input, enabled);
        const result = await this.search(ctx, input, enabled);
        return result.items.map((row: any) => mapToSearchResult(row, this.options.indexCurrencyCode ? row.si_currencyCode : ctx.currencyCode));
    }
    async getTotalCount(ctx: RequestContext, input: FootwearSearchInput, enabled: boolean) {
        if (!this.filtered(input)) return this.native.getTotalCount(ctx, input, enabled);
        return Number((await this.search(ctx, input, enabled)).total);
    }
    /**
     * Variantes que cumplen el filtro, sumando las de cada modelo de la búsqueda agrupada. Con la misma entrada que
     * `getSearchResults` agrupado reutiliza su consulta: no hace otra lectura (RNF-03).
     */
    async getVariantCount(ctx: RequestContext, input: FootwearSearchInput, enabled: boolean) {
        if (!this.filtered(input)) return this.native.getTotalCount(ctx, { ...input, groupByProduct: false }, enabled);
        return Number((await this.search(ctx, input, enabled)).variants);
    }
    async getFacetValueIds(ctx: RequestContext, input: FootwearSearchInput, enabled: boolean) {
        if (!this.filtered(input)) return this.native.getFacetValueIds(ctx, input, enabled);
        return createFacetIdCountMap((await this.search(ctx, input, enabled)).groups);
    }
    async getCollectionIds(ctx: RequestContext, input: FootwearSearchInput, enabled: boolean) {
        if (!this.filtered(input)) return this.native.getCollectionIds(ctx, input, enabled);
        return createCollectionIdCountMap((await this.search(ctx, input, enabled)).groups);
    }
    /**
     * Valores de los filtros de calzado de las variantes activas del canal. Con `collectionSlug` o `workshop` se limitan
     * a la categoría o al taller que se está viendo (ECOMM-80). `colors` resume los colores que registraron los talleres:
     * el valor es el que filtra (`footwear.color`), el nombre el más usado y `hex` el código más usado, si es válido.
     */
    async filterValues(ctx: RequestContext, scope: FootwearFilterScope = {}) {
        const collectionSlug = scopeValue(scope.collectionSlug, 'Categoría inválida.');
        const workshop = scopeValue(scope.workshop, 'Taller inválido.');
        const params = [ctx.channelId, collectionSlug, workshop];
        const variants = `SELECT v.id, v."productId" FROM product_variant v JOIN product p ON p.id=v."productId"
            WHERE v.enabled AND p.enabled AND v."deletedAt" IS NULL AND p."deletedAt" IS NULL
            AND EXISTS(SELECT 1 FROM product_variant_channels_channel vc WHERE vc."productVariantId"=v.id AND vc."channelId"=$1)
            AND ($2::varchar IS NULL OR EXISTS(SELECT 1 FROM collection_product_variants_product_variant cv
                JOIN collection_channels_channel cc ON cc."collectionId"=cv."collectionId" AND cc."channelId"=$1
                JOIN collection_translation ct ON ct."baseId"=cv."collectionId" AND ct.slug=$2
                WHERE cv."productVariantId"=v.id))
            AND ($3::varchar IS NULL OR EXISTS(SELECT 1 FROM product_variant_channels_channel own
                JOIN channel workshop ON workshop.id=own."channelId" AND workshop.code=$3
                JOIN seller_profile sp ON sp."channelId"=workshop.id AND sp.status='ACTIVE'
                WHERE own."productVariantId"=v.id))`;
        const repository = this.connection.getRepository(ctx, ProductVariant);
        const [rows, colors, styles] = await Promise.all([
            repository.query(`WITH scope AS MATERIALIZED (${variants})
                SELECT entry.key,array_agg(DISTINCT item.value ORDER BY item.value) AS values
                FROM scope JOIN footwear_catalog_attribute fa ON fa."variantId"=scope.id
                CROSS JOIN LATERAL jsonb_each(fa.attributes) entry CROSS JOIN LATERAL jsonb_array_elements_text(entry.value) item(value)
                GROUP BY entry.key`, params),
            repository.query(`WITH scope AS MATERIALIZED (${variants}),
                registered AS (SELECT scope.id FROM scope JOIN product_variant v ON v.id=scope.id
                    WHERE jsonb_typeof(v."customFieldsColores")='array' AND jsonb_array_length(v."customFieldsColores")>0),
                options AS (
                    SELECT scope.id AS variant, scope."productId" AS product, o."customFieldsColores" AS colours,
                        coalesce((SELECT t.name FROM product_option_translation t WHERE t."baseId"=o.id ORDER BY t."languageCode"=$4 DESC, t.id LIMIT 1), o.code) AS name
                    FROM scope JOIN product_variant_options_product_option link ON link."productVariantId"=scope.id
                    JOIN product_option o ON o.id=link."productOptionId" AND o."deletedAt" IS NULL
                    JOIN product_option_group g ON g.id=o."groupId" AND g."deletedAt" IS NULL
                    WHERE g.code ~ '^(calzado-color($|-)|color$|colour$)'),
                named AS (
                    SELECT scope."productId" AS product, c->>'nombre' AS name, c->>'codigo' AS code
                    FROM scope JOIN registered USING (id) JOIN product_variant v ON v.id=scope.id
                    CROSS JOIN LATERAL jsonb_array_elements(v."customFieldsColores") c
                    UNION ALL
                    SELECT options.product, c->>'nombre', c->>'codigo' FROM options
                    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(options.colours)='array' THEN options.colours ELSE '[]' END) c
                    WHERE options.variant NOT IN (SELECT id FROM registered)
                    UNION ALL
                    SELECT options.product, options.name, NULL FROM options
                    WHERE options.variant NOT IN (SELECT id FROM registered)
                    AND NOT (jsonb_typeof(options.colours)='array' AND jsonb_array_length(options.colours)>0))
                SELECT footwear_normalize(name) AS value, mode() WITHIN GROUP (ORDER BY btrim(name)) AS name,
                    mode() WITHIN GROUP (ORDER BY lower(btrim(code))) FILTER (WHERE btrim(code) ~* '^#([0-9a-f]{3}|[0-9a-f]{6})$') AS hex
                FROM named WHERE footwear_normalize(name)<>'' GROUP BY 1 ORDER BY 1`, [...params, ctx.languageCode]),
            repository.query(`WITH scope AS MATERIALIZED (${variants})
                SELECT DISTINCT p."customFieldsEstilo" AS value FROM scope JOIN product p ON p.id=scope."productId"
                WHERE p."customFieldsEstilo" IS NOT NULL AND btrim(p."customFieldsEstilo")<>''`, params),
        ]);
        const styleOrder = (value: string) => { const index = FOOTWEAR_ESTILOS.findIndex(item => item.value === value); return index < 0 ? FOOTWEAR_ESTILOS.length : index; };
        return {
            ...Object.fromEntries(footwearKeys.map(key => [key, rows.find((row: any) => row.key === key)?.values || []])),
            // ECOMM-109: `horma` se mantiene vacío por compatibilidad con tiendas compiladas antes de quitarla.
            horma: [] as string[],
            colors: colors.map((row: any) => ({ value: row.value, name: row.name, hex: row.hex ?? null })),
            estilos: styles.map((row: any) => String(row.value)).sort((a: string, b: string) => styleOrder(a) - styleOrder(b) || a.localeCompare(b, 'es')),
        } as Record<typeof footwearKeys[number], string[]> & { horma: string[]; colors: FootwearColorSwatch[]; estilos: string[] };
    }
}
