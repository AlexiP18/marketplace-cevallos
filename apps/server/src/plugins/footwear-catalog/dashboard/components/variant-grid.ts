/**
 * Precio de una variante según las reglas de su ficha. Módulo puro, probado en test/ecomm198.test.cjs. La tabla de
 * combinaciones está en `shared/variant-grid.ts` desde ECOMM-216, porque también la usa Bodega.
 */
export * from '../../../shared/variant-grid';

export type PriceRules = {
    precioBase?: number | null;
    margenGanancia?: number | null;
    ajustesRangoTalla?: Array<{ rangoTalla?: string | null; ajuste?: number | null; factorMaterial?: unknown } | null> | null;
    ajustesCapellada?: Array<{ capellada?: string | null; ajuste?: number | null } | null> | null;
    ajustesSuela?: Array<{ suela?: string | null; ajuste?: number | null } | null> | null;
    extrasPrecio?: Array<{ ajuste?: number | null } | null> | null;
};

/** ECOMM-208: IVA del almacén: tasa en porcentaje y si el canal guarda el precio de la variante con IVA (el PVP). */
export type PriceTax = { ratePercent: number; pricesIncludeTax: boolean };

/**
 * ECOMM-208: desglose de un precio, en centavos. El costo (base + ajustes + extras) más el margen da el precio sin IVA;
 * ese precio más el IVA del almacén da el PVP, lo que paga el comprador. Cada paso se redondea al centavo.
 */
export function priceBreakdown(cost: number, marginBasis: number, ratePercent: number) {
    // Se multiplica antes de dividir: 3250 × 1,15 da 3737,4999… en coma flotante y redondeaba un centavo abajo.
    const net = Math.round(cost * (10000 + marginBasis) / 10000);
    const pvp = Math.round(net * (100 + ratePercent) / 100);
    return { cost, net, tax: pvp - net, pvp };
}

/**
 * ECOMM-238: porcentaje de material de un rango de talla, en centésimas de punto (10000 = 100 %). Sin dato vale 100 %,
 * así los productos anteriores conservan sus precios. Los límites también los revisa el servidor (catalog-custom-fields.ts).
 */
export const MATERIAL_FULL = 10000;
export const MATERIAL_LIMITS = { min: 1000, max: 30000 } as const;

/** Partes de una configuración, en centavos; `materialFactor` en centésimas de punto. */
export type CostParts = { base: number; rangeAdjustment: number; materialFactor: number; upper: number; sole: number; extras: number };

/**
 * Costo de una configuración: base + ajuste fijo del rango + (capellada + suela) × porcentaje de material del rango +
 * extras. ECOMM-238: el porcentaje solo escala la capellada y la suela, que son lo que crece con la talla; el material
 * escalado se redondea al centavo.
 */
export function configurationCost(parts: CostParts): number {
    const material = Math.round((parts.upper + parts.sole) * parts.materialFactor / MATERIAL_FULL);
    return parts.base + parts.rangeAdjustment + material + parts.extras;
}

/** Costo de una configuración según las reglas de la ficha. En centavos. */
export function variantCost(rules: PriceRules, choice: { range?: string; upper: string; sole: string }): number {
    const range = rules.ajustesRangoTalla?.find(item => item?.rangoTalla === choice.range);
    return configurationCost({
        base: rules.precioBase ?? 0,
        rangeAdjustment: range?.ajuste ?? 0,
        // El tipo generado de la consulta puede no conocer el campo todavía: se acepta solo un número.
        materialFactor: typeof range?.factorMaterial === 'number' ? range.factorMaterial : MATERIAL_FULL,
        upper: rules.ajustesCapellada?.find(item => item?.capellada === choice.upper)?.ajuste ?? 0,
        sole: rules.ajustesSuela?.find(item => item?.suela === choice.sole)?.ajuste ?? 0,
        extras: rules.extrasPrecio?.reduce((total, item) => total + (item?.ajuste ?? 0), 0) ?? 0,
    });
}

/**
 * Precio que se guarda en la variante, en centavos: costo × (1 + margen) es el precio sin IVA. ECOMM-208: con el IVA del
 * almacén, si el canal guarda precios con IVA se guarda el PVP (precio sin IVA + IVA); si no, el precio sin IVA.
 */
export function variantPrice(rules: PriceRules, choice: { range?: string; upper: string; sole: string }, tax?: PriceTax): number {
    const price = priceBreakdown(variantCost(rules, choice), rules.margenGanancia ?? 0, tax?.ratePercent ?? 0);
    return tax?.pricesIncludeTax ? price.pvp : price.net;
}
