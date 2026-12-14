/**
 * Precio de una variante según las reglas de su ficha. Módulo puro, probado en test/ecomm198.test.cjs. La tabla de
 * combinaciones está en `shared/variant-grid.ts` desde ECOMM-216, porque también la usa Bodega.
 */
export * from '../../../shared/variant-grid';

export type PriceRules = {
    precioBase?: number | null;
    margenGanancia?: number | null;
    ajustesRangoTalla?: Array<{ rangoTalla?: string | null; ajuste?: number | null } | null> | null;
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

/** Costo de una configuración: base + ajuste de rango, capellada y suela + extras. En centavos. */
export function variantCost(rules: PriceRules, choice: { range?: string; upper: string; sole: string }): number {
    const range = rules.ajustesRangoTalla?.find(item => item?.rangoTalla === choice.range)?.ajuste ?? 0;
    const upper = rules.ajustesCapellada?.find(item => item?.capellada === choice.upper)?.ajuste ?? 0;
    const sole = rules.ajustesSuela?.find(item => item?.suela === choice.sole)?.ajuste ?? 0;
    const extras = rules.extrasPrecio?.reduce((total, item) => total + (item?.ajuste ?? 0), 0) ?? 0;
    return (rules.precioBase ?? 0) + range + upper + sole + extras;
}

/**
 * Precio que se guarda en la variante, en centavos: costo × (1 + margen) es el precio sin IVA. ECOMM-208: con el IVA del
 * almacén, si el canal guarda precios con IVA se guarda el PVP (precio sin IVA + IVA); si no, el precio sin IVA.
 */
export function variantPrice(rules: PriceRules, choice: { range?: string; upper: string; sole: string }, tax?: PriceTax): number {
    const price = priceBreakdown(variantCost(rules, choice), rules.margenGanancia ?? 0, tax?.ratePercent ?? 0);
    return tax?.pricesIncludeTax ? price.pvp : price.net;
}
