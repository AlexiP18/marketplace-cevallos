import { Injectable } from '@nestjs/common';
import { ID, Product, ProductVariant, ProductVariantService, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { optionGroupMatches } from '../../shared/variant-grid';
import { rangeForSize } from '../catalog-vocabulary';
import { type PriceRules, variantPrice } from '../pricing';
import { PriceTaxService } from './price-tax.service';
import { WorkshopVocabularyService } from './workshop-vocabulary.service';

export type VariantPriceChange = { variantId: string; sku: string; current: number; next: number };
export type VariantPricePreview = {
    /** Variantes cuyo precio guardado no es el de la tabla. */
    changed: number;
    /** Variantes que ya tienen el precio de la tabla. */
    unchanged: number;
    /** Variantes sin talla, capellada o suela reconocible, o con una talla fuera de los rangos del producto. */
    skipped: number;
    /** Hasta cinco cambios, para mostrar antes de confirmar. */
    examples: VariantPriceChange[];
};

type Row = { id: number; sku: string; price: number | null; options: Array<{ group: string; name: string }> | null };

/** Cuántas variantes se actualizan por llamada a `ProductVariantService.update`. */
const BATCH = 50;

/**
 * ECOMM-239: aplica los precios de la tabla de la ficha (precio manual o sugerencia de la fórmula) a las variantes que ya
 * existen. El servidor calcula con los datos guardados del producto, el IVA del almacén y los rangos del taller, con el
 * mismo módulo (`pricing.ts`) que usa la ficha. Solo toca el precio del canal activo.
 */
@Injectable()
export class VariantPricingService {
    constructor(
        private connection: TransactionalConnection,
        private variants: ProductVariantService,
        private priceTax: PriceTaxService,
        private vocabulary: WorkshopVocabularyService,
    ) {}

    async preview(ctx: RequestContext, productId: ID): Promise<VariantPricePreview> {
        const { changes, unchanged, skipped } = await this.compute(ctx, productId);
        return { changed: changes.length, unchanged, skipped, examples: changes.slice(0, 5) };
    }

    async apply(ctx: RequestContext, productId: ID): Promise<VariantPricePreview> {
        const { changes, unchanged, skipped } = await this.compute(ctx, productId);
        for (let start = 0; start < changes.length; start += BATCH) {
            // El id va como número, igual que lo deja la API después de decodificarlo. Con el texto «433», TypeORM no
            // reconoce la variante guardada e inserta una nueva sin producto que se lleva las traducciones de la original.
            await this.variants.update(ctx, changes.slice(start, start + BATCH).map(change => ({ id: Number(change.variantId), price: change.next })));
        }
        return { changed: changes.length, unchanged, skipped, examples: changes.slice(0, 5) };
    }

    private async compute(ctx: RequestContext, productId: ID) {
        const product = await this.connection.findOneInChannel(ctx, Product, productId, ctx.channelId);
        if (!product || product.deletedAt) throw new UserInputError('El producto no pertenece a este almacén.');
        const fields = (product.customFields ?? {}) as PriceRules & { rangoTallas?: string[] | null };
        const selected = fields.rangoTallas ?? [];
        const ranges = (await this.vocabulary.vocabulary(ctx)).ranges.filter(range => selected.includes(range.value));
        const tax = await this.priceTax.forChannel(ctx);
        const rows: Row[] = await this.connection.getRepository(ctx, ProductVariant).query(
            `SELECT v.id, v.sku, p.price, o.options
               FROM product_variant v
               JOIN product_variant_channels_channel vc ON vc."productVariantId" = v.id AND vc."channelId" = $2
               LEFT JOIN product_variant_price p ON p."variantId" = v.id AND p."channelId" = $2 AND p."currencyCode" = $3
               LEFT JOIN LATERAL (
                   SELECT json_agg(json_build_object('group', g.code, 'name',
                          (SELECT t.name FROM product_option_translation t WHERE t."baseId" = po.id ORDER BY (t."languageCode" = $4) DESC, t.id LIMIT 1))) AS options
                     FROM product_variant_options_product_option vo
                     JOIN product_option po ON po.id = vo."productOptionId"
                     JOIN product_option_group g ON g.id = po."groupId"
                    WHERE vo."productVariantId" = v.id) o ON true
              WHERE v."productId" = $1 AND v."deletedAt" IS NULL
              ORDER BY v.id`,
            [Number(product.id), Number(ctx.channelId), ctx.channel.defaultCurrencyCode, ctx.languageCode]);
        const changes: VariantPriceChange[] = [];
        let unchanged = 0;
        let skipped = 0;
        for (const row of rows) {
            const option = (kind: 'size' | 'capellada' | 'suela') => row.options?.find(item => optionGroupMatches(item.group, kind))?.name;
            const size = option('size');
            const upper = option('capellada');
            const sole = option('suela');
            const range = size ? rangeForSize(size, ranges) : undefined;
            if (!size || !upper || !sole || (ranges.length > 0 && !range)) { skipped++; continue; }
            const next = variantPrice(fields, { range, upper, sole }, tax);
            if (next < 0) { skipped++; continue; }
            if (row.price === next) unchanged++;
            else changes.push({ variantId: String(row.id), sku: row.sku, current: Number(row.price ?? 0), next });
        }
        return { changes, unchanged, skipped };
    }
}
