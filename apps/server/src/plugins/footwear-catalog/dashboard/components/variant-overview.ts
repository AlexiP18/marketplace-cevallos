/**
 * ECOMM-209: resumen de las variantes de un producto para su ficha: qué colores, capelladas, suelas y tallas se combinaron y
 * qué tiene cada combinación. Módulo puro, sin React ni API: lo usa «Variantes de producto» y lo prueba ecomm209.test.cjs.
 */
export type OverviewColor = { nombre: string; codigo: string | null };
export type OverviewVariant = {
    id: string; sku: string; color: string; colors: OverviewColor[]; upper: string; sole: string; size: string;
    price: number; sellable: number; unlocated: number; photo?: string | null;
};
export type OverviewSize = { id: string; sku: string; size: string; sellable: number; unlocated: number };
export type OverviewCombination = {
    key: string; color: string; colors: OverviewColor[]; upper: string; sole: string; photo: string | null;
    sizes: OverviewSize[]; sellable: number; unlocated: number; prices: [number, number];
};

const bySize = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true });
const byName = (a: string, b: string) => a.localeCompare(b, 'es');

const toneKey = (name: string) => name.trim().toLocaleLowerCase('es');
/** Tono de cada color del producto, por nombre. */
export const colorTones = (colors: readonly OverviewColor[]) => new Map(colors.filter(color => color.nombre && color.codigo).map(color => [toneKey(color.nombre), color.codigo!]));
/** Colores de una variante con su tono: el propio o, si no lo guarda, el del producto. */
export const withTones = (colors: readonly OverviewColor[], tones: ReadonlyMap<string, string>): OverviewColor[] => colors.map(color => ({ ...color, codigo: color.codigo || tones.get(toneKey(color.nombre)) || null }));

/** Tallas seguidas como rangos: «21–26, 35–40». Una talla que no es un entero va sola. */
export function sizeRangesText(sizes: readonly string[]) {
    const runs: string[][] = [];
    for (const size of [...new Set(sizes)].sort(bySize)) {
        const run = runs.at(-1);
        const whole = /^\d+$/.test(size) && run && /^\d+$/.test(run.at(-1)!);
        if (whole && Number(size) === Number(run.at(-1)) + 1) run.push(size); else runs.push([size]);
    }
    return runs.map(run => run.length === 1 ? run[0] : `${run[0]}–${run.at(-1)}`).join(', ');
}

/** Combinaciones de color, capellada y suela con sus tallas. Primero las que tienen pares, de más a menos. */
export function variantOverview(variants: readonly OverviewVariant[]) {
    const combinations = new Map<string, OverviewCombination>();
    const tally = (read: (variant: OverviewVariant) => string) => {
        const counts = new Map<string, number>();
        for (const variant of variants) counts.set(read(variant), (counts.get(read(variant)) ?? 0) + 1);
        return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => byName(a.name, b.name));
    };
    for (const variant of variants) {
        const key = JSON.stringify([variant.color, variant.upper, variant.sole]);
        const item = combinations.get(key) ?? {
            key, color: variant.color, colors: variant.colors, upper: variant.upper, sole: variant.sole, photo: null,
            sizes: [], sellable: 0, unlocated: 0, prices: [variant.price, variant.price] as [number, number],
        };
        item.photo ??= variant.photo ?? null;
        item.sizes.push({ id: variant.id, sku: variant.sku, size: variant.size, sellable: variant.sellable, unlocated: variant.unlocated });
        item.sellable += variant.sellable;
        item.unlocated += variant.unlocated;
        item.prices = [Math.min(item.prices[0], variant.price), Math.max(item.prices[1], variant.price)];
        combinations.set(key, item);
    }
    const list = [...combinations.values()].sort((a, b) => b.sellable + b.unlocated - a.sellable - a.unlocated || byName(a.color, b.color) || byName(a.upper, b.upper) || byName(a.sole, b.sole));
    for (const item of list) item.sizes.sort((a, b) => bySize(a.size, b.size));
    const prices = variants.map(variant => variant.price);
    return {
        variants: variants.length,
        colors: tally(variant => variant.color).map(item => ({ ...item, colors: variants.find(variant => variant.color === item.name)!.colors })),
        uppers: tally(variant => variant.upper),
        soles: tally(variant => variant.sole),
        sizes: sizeRangesText(variants.map(variant => variant.size)),
        sizeCount: new Set(variants.map(variant => variant.size)).size,
        sellable: variants.reduce((sum, variant) => sum + variant.sellable, 0),
        unlocated: variants.reduce((sum, variant) => sum + variant.unlocated, 0),
        prices: prices.length ? [Math.min(...prices), Math.max(...prices)] as [number, number] : null,
        stocked: list.filter(item => item.sellable + item.unlocated > 0),
        empty: list.filter(item => item.sellable + item.unlocated <= 0),
    };
}
