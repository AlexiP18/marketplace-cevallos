import type { ProductInfo } from './product-info';

/** ECOMM-214: elegir una variante por pasos, con las opciones de su producto. Puro: la pantalla solo lo dibuja. */
export type ChoiceProduct = { id: string; name: string; customFields?: { codigo?: string | null } | null; featuredAsset?: { preview: string } | null };
export type ChoiceOption = { id: string; name: string; customFields?: { colores?: Array<{ nombre?: string | null; codigo?: string | null } | null> | null } | null };
export type ChoiceGroup = { id: string; code: string; options: ChoiceOption[] };
export type ChoiceVariant = { id: string; sku: string; optionIds: string[]; /** Tonos HEX guardados en la variante. */ colorCodes?: string[] };
export type StepKey = 'color' | 'capellada' | 'suela' | 'talla';
export type Picks = Partial<Record<StepKey, string>>;
export type ChoiceStep = { key: StepKey; label: string; options: ChoiceOption[]; value: string; /** Falta elegir un paso anterior. */ waiting: boolean };

/** En el orden en que se arma un par; el código del grupo lleva el tipo, como en las etiquetas. */
export const STEPS: ReadonlyArray<{ key: StepKey; label: string; kinds: string[] }> = [
    { key: 'color', label: 'Combinación de color', kinds: ['color', 'colour'] },
    { key: 'capellada', label: 'Capellada', kinds: ['capellada'] },
    { key: 'suela', label: 'Suela', kinds: ['suela'] },
    { key: 'talla', label: 'Número', kinds: ['talla', 'size'] },
];

/**
 * Pasos con las opciones que tienen variante después de lo ya elegido. Un paso con una sola opción queda elegido, y una
 * elección que deja de existir al cambiar un paso anterior se descarta. Un paso que el producto no usa no aparece.
 */
export function choiceSteps(groups: readonly ChoiceGroup[], variants: readonly ChoiceVariant[], picks: Picks): { steps: ChoiceStep[]; matches: ChoiceVariant[] } {
    let matches = [...variants];
    let waiting = false;
    const steps: ChoiceStep[] = [];
    for (const { key, label, kinds } of STEPS) {
        const own = groups.filter(group => kinds.some(kind => group.code.toLowerCase().includes(kind))).flatMap(group => group.options);
        if (!own.some(option => variants.some(variant => variant.optionIds.includes(option.id)))) continue;
        const options = own.filter(option => matches.some(variant => variant.optionIds.includes(option.id)))
            .sort((a, b) => key === 'talla' ? a.name.localeCompare(b.name, 'es', { numeric: true }) : 0);
        const value = waiting ? '' : options.some(option => option.id === picks[key]) ? picks[key]! : options.length === 1 ? options[0].id : '';
        steps.push({ key, label, options: waiting ? [] : options, value, waiting });
        if (value) matches = matches.filter(variant => variant.optionIds.includes(value));
        else waiting = true;
    }
    return { steps, matches };
}

/** Elecciones que llevan a una variante concreta (la de una etiqueta leída). */
export function picksOf(groups: readonly ChoiceGroup[], variant: ChoiceVariant): Picks {
    return Object.fromEntries(choiceSteps(groups, [variant], {}).steps.map(step => [step.key, step.value]));
}

/** Tonos del color: los de la variante; casi ninguna opción de color los tiene guardados. */
export function colorCodesOf(variant: ChoiceVariant | undefined, option: ChoiceOption | undefined) {
    if (variant?.colorCodes?.length) return variant.colorCodes;
    return (option?.customFields?.colores ?? []).map(color => String(color?.codigo ?? '')).filter(code => /^#[0-9a-f]{6}$/i.test(code));
}

/** Ficha de la variante elegida, con los datos que ya están en pantalla. */
export function chosenProductInfo(product: ChoiceProduct, variant: ChoiceVariant, steps: readonly ChoiceStep[]): ProductInfo {
    const option = (key: StepKey) => { const step = steps.find(item => item.key === key); return step?.options.find(item => item.id === step.value); };
    const name = (key: StepKey) => option(key)?.name ?? '';
    return {
        variantId: variant.id, sku: variant.sku, productId: product.id, productName: product.name, productCode: product.customFields?.codigo ?? '', variantName: variant.sku,
        attributes: { talla: name('talla'), color: name('color'), capellada: name('capellada'), suela: name('suela') },
        colorCodes: colorCodesOf(variant, option('color')),
        featuredAsset: product.featuredAsset ?? null,
    };
}
