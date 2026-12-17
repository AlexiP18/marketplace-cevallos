import { Injectable } from '@nestjs/common';
import { DEFAULT_CHANNEL_CODE } from '@vendure/common/lib/shared-constants';
import { Channel, Product, ProductVariant, ProductVariantPrice, RequestContext, TaxCategory, TaxRate, TaxRateService, TransactionalConnection, UserInputError } from '@vendure/core';
import { changedRateName, isValidRate } from '../price-tax';

export type FootwearPriceTax = { ratePercent: number; pricesIncludeTax: boolean; categoryName: string | null };
export type UpdatePriceTaxInput = { ratePercent: number; recalculatePrices: boolean };

/**
 * ECOMM-208: IVA con el que la ficha pasa del precio sin IVA al PVP. Es la tasa de la categoría de impuesto por defecto
 * (la que reciben las variantes nuevas) en la zona de impuestos del canal. `pricesIncludeTax` dice si el canal guarda el
 * precio de la variante con IVA (el PVP) o sin él.
 */
@Injectable()
export class PriceTaxService {
    constructor(private connection: TransactionalConnection, private taxRates: TaxRateService) {}

    async forChannel(ctx: RequestContext): Promise<FootwearPriceTax> {
        const category = await this.connection.getRepository(ctx, TaxCategory).findOne({ where: { isDefault: true } });
        const zone = ctx.channel.defaultTaxZone;
        const rate = category && zone ? await this.taxRates.getApplicableTaxRate(ctx, zone, category) : null;
        return { ratePercent: Number(rate?.value ?? 0), pricesIncludeTax: ctx.channel.pricesIncludeTax, categoryName: category?.name ?? null };
    }

    /** ECOMM-219: cuántas variantes y almacenes usan esta tasa, para la página del IVA. */
    async usage(ctx: RequestContext) {
        const { category, channels } = await this.scope(ctx);
        const stores = channels.filter(channel => channel.code !== DEFAULT_CHANNEL_CODE);
        const variants = stores.length ? await this.connection.getRepository(ctx, ProductVariant).createQueryBuilder('variant')
            .innerJoin('variant.channels', 'channel', 'channel.id IN (:...ids)', { ids: stores.map(channel => channel.id) })
            .where('variant.deletedAt IS NULL AND variant.taxCategoryId = :category', { category: category.id }).getCount() : 0;
        return { variants, warehouses: stores.length };
    }

    /**
     * ECOMM-219: cambia el IVA de todos los almacenes. Con `recalculatePrices`, el precio sin IVA de cada variante se
     * mantiene y su PVP pasa a la tasa nueva; si no, el PVP sigue igual y cambia lo que queda sin IVA. Los pedidos ya
     * hechos conservan el impuesto con que se cobraron.
     */
    async update(ctx: RequestContext, input: UpdatePriceTaxInput): Promise<FootwearPriceTax> {
        if (!isValidRate(input.ratePercent)) throw new UserInputError('El IVA es un porcentaje de 0 a 100, con dos decimales como máximo.');
        const { category, rate, channels } = await this.scope(ctx);
        const locked = await this.connection.getRepository(ctx, TaxRate).findOneOrFail({ where: { id: rate.id }, lock: { mode: 'pessimistic_write' } });
        const previous = Number(locked.value);
        if (previous === input.ratePercent) throw new UserInputError(`El IVA ya es ${input.ratePercent} %.`);
        const gross = channels.filter(channel => channel.pricesIncludeTax).map(channel => channel.id);
        if (input.recalculatePrices && gross.length) {
            // Cada paso se redondea al centavo, igual que en la ficha. Un PVP calculado por la ficha da exactamente el
            // que ella mostrará; uno escrito a mano puede variar un centavo.
            await this.connection.getRepository(ctx, ProductVariantPrice).query(
                `UPDATE product_variant_price SET price = round(round(price * 100 / (100 + $1::numeric)) * (100 + $2::numeric) / 100)
                 WHERE "channelId" = ANY($3) AND "variantId" IN (SELECT id FROM product_variant WHERE "taxCategoryId" = $4)`,
                [previous, input.ratePercent, gross, category.id]);
        }
        // ECOMM-239: los precios manuales de la ficha son PVP. Se ajustan como el precio que guarda la variante: en un
        // canal con IVA incluido, solo si se recalculan los precios; en uno sin IVA incluido siempre, porque ahí la
        // variante guarda el precio sin IVA y su PVP cambia con la tasa.
        const manualChannels = channels.filter(channel => !channel.pricesIncludeTax || input.recalculatePrices).map(channel => channel.id);
        if (manualChannels.length) {
            await this.connection.getRepository(ctx, Product).query(
                `UPDATE product SET "customFieldsPreciosmanuales" = (
                     SELECT jsonb_agg(CASE WHEN jsonb_typeof(item -> 'precio') = 'number'
                         THEN jsonb_set(item, '{precio}', to_jsonb(round(round((item ->> 'precio')::numeric * 100 / (100 + $1::numeric)) * (100 + $2::numeric) / 100)::int))
                         ELSE item END ORDER BY position)
                       FROM jsonb_array_elements("customFieldsPreciosmanuales") WITH ORDINALITY AS entry(item, position))
                 WHERE jsonb_typeof("customFieldsPreciosmanuales") = 'array' AND jsonb_array_length("customFieldsPreciosmanuales") > 0
                   AND id IN (SELECT "productId" FROM product_channels_channel WHERE "channelId" = ANY($3))`,
                [previous, input.ratePercent, manualChannels]);
        }
        // El nombre de la categoría lleva el porcentaje y se ve en el dashboard.
        await this.connection.getRepository(ctx, TaxCategory).update(category.id, { name: changedRateName(category.name, input.ratePercent) });
        // Va al final: confirma la transacción, refresca las tasas en memoria y vuelve a indexar el buscador.
        await this.taxRates.update(ctx, { id: rate.id, value: input.ratePercent, name: changedRateName(locked.name, input.ratePercent) });
        return this.forChannel(ctx);
    }

    /** La tasa de la categoría por defecto en la zona del canal, y los canales que la usan. */
    private async scope(ctx: RequestContext) {
        const category = await this.connection.getRepository(ctx, TaxCategory).findOne({ where: { isDefault: true } });
        const zone = ctx.channel.defaultTaxZone;
        const rate = category && zone ? await this.connection.getRepository(ctx, TaxRate).createQueryBuilder('rate')
            .where('rate.enabled = true AND rate.customerGroupId IS NULL AND rate.categoryId = :category AND rate.zoneId = :zone', { category: category.id, zone: zone.id }).getOne() : null;
        if (!category || !zone || !rate) throw new UserInputError('No hay una tasa de IVA activa para la zona de impuestos de este canal.');
        const channels = await this.connection.getRepository(ctx, Channel).find({ where: { defaultTaxZone: { id: zone.id } } });
        return { category, rate, channels };
    }
}
