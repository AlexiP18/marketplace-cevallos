import { Injectable } from '@nestjs/common';
import { RequestContext, TaxCategory, TaxRateService, TransactionalConnection } from '@vendure/core';

export type FootwearPriceTax = { ratePercent: number; pricesIncludeTax: boolean; categoryName: string | null };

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
}
