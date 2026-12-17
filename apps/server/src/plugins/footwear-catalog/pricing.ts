/**
 * Precio de una variante según las reglas de su ficha. Módulo puro: lo usan la ficha, la tabla de variantes y, desde
 * ECOMM-239, el servidor al aplicar los precios a las variantes existentes. Probado en test/ecomm198, ecomm208, ecomm238
 * y ecomm239.
 */
export type PriceRules = {
    precioBase?: number | null;
    margenGanancia?: number | null;
    ajustesRangoTalla?: Array<{ rangoTalla?: string | null; ajuste?: number | null; factorMaterial?: unknown } | null> | null;
    ajustesCapellada?: Array<{ capellada?: string | null; ajuste?: number | null } | null> | null;
    ajustesSuela?: Array<{ suela?: string | null; ajuste?: number | null } | null> | null;
    extrasPrecio?: Array<{ ajuste?: number | null } | null> | null;
    /**
     * ECOMM-239: PVP escritos a mano por configuración (rango, capellada y suela), en centavos: una lista de `ManualPrice`.
     * Se acepta cualquier valor porque el tipo generado de una consulta puede no conocer el campo; se revisa al leerlo.
     */
    preciosManuales?: unknown;
};

/** ECOMM-239: precio manual de una configuración. `precio` es el PVP, lo que paga el comprador, en centavos. */
export type ManualPrice = { rangoTalla?: string | null; capellada?: string | null; suela?: string | null; precio?: unknown };
export type PriceChoice = { range?: string; upper: string; sole: string };

/** ECOMM-239: límites del precio manual, en centavos (de $0,01 a $10.000). El servidor los revisa en catalog-custom-fields.ts. */
export const MANUAL_PRICE_LIMITS = { min: 1, max: 1_000_000 } as const;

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
export function variantCost(rules: PriceRules, choice: PriceChoice): number {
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

/** ECOMM-239: clave de una configuración en la tabla de precios. */
export const configurationKey = (choice: { range?: string | null; upper?: string | null; sole?: string | null }) =>
    [choice.range ?? '', choice.upper ?? '', choice.sole ?? ''].join('\u0000');

/** ECOMM-239: PVP escrito a mano para la configuración, o `null` si usa la sugerencia de la fórmula. */
export function manualPrice(rules: PriceRules, choice: PriceChoice): number | null {
    const key = configurationKey(choice);
    const list: Array<ManualPrice | null> = Array.isArray(rules.preciosManuales) ? rules.preciosManuales : [];
    const found = list.find(item => item && configurationKey({ range: item.rangoTalla, upper: item.capellada, sole: item.suela }) === key);
    return typeof found?.precio === 'number' && Number.isInteger(found.precio) && found.precio >= MANUAL_PRICE_LIMITS.min ? found.precio : null;
}

/** ECOMM-239: precio sin IVA que corresponde a un PVP, redondeado al centavo. */
export const netFromPvp = (pvp: number, ratePercent: number) => Math.round(pvp * 100 / (100 + ratePercent));

/**
 * ECOMM-239: desglose de una configuración: el de la fórmula o, si hay precio manual, ese PVP con el precio sin IVA que
 * le corresponde. `suggested` es siempre el PVP de la fórmula.
 */
export function configurationPrice(rules: PriceRules, choice: PriceChoice, ratePercent: number) {
    const formula = priceBreakdown(variantCost(rules, choice), rules.margenGanancia ?? 0, ratePercent);
    const manual = manualPrice(rules, choice);
    if (manual === null) return { ...formula, suggested: formula.pvp, manual: false };
    const net = netFromPvp(manual, ratePercent);
    return { cost: formula.cost, net, tax: manual - net, pvp: manual, suggested: formula.pvp, manual: true };
}

/**
 * Precio que se guarda en la variante, en centavos: costo × (1 + margen) es el precio sin IVA. ECOMM-208: con el IVA del
 * almacén, si el canal guarda precios con IVA se guarda el PVP (precio sin IVA + IVA); si no, el precio sin IVA.
 * ECOMM-239: un precio manual de la configuración manda sobre la fórmula.
 */
export function variantPrice(rules: PriceRules, choice: PriceChoice, tax?: PriceTax): number {
    const price = configurationPrice(rules, choice, tax?.ratePercent ?? 0);
    return tax?.pricesIncludeTax ? price.pvp : price.net;
}
