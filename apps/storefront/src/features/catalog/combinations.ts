/**
 * Combinaciones de un modelo en Mayorista B2B (ECOMM-98): color + capellada + suela. Una tarjeta por modelo permite
 * elegir la combinación; las tallas, el stock y la curva son los de la combinación elegida.
 * Módulo puro (probado en tests/catalog).
 */
export type CombinationAttribute = "color" | "material" | "sole";
export const COMBINATION_ATTRIBUTES: CombinationAttribute[] = ["color", "material", "sole"];

type Variantish = {
  color: string | null;
  material: string | null;
  sole: string | null;
  size: string | null;
  stockAvailable: number | null;
};

export interface Combination<T extends Variantish> {
  key: string;
  color: string | null;
  material: string | null;
  sole: string | null;
  /** Variantes ordenadas por talla. */
  variants: T[];
}

export function combinationKey(variant: Pick<Variantish, CombinationAttribute>) {
  return COMBINATION_ATTRIBUTES.map((attribute) => variant[attribute] ?? "").join("|");
}

const sizeOrder = (size: string | null) => {
  const value = Number.parseFloat((size ?? "").replace(",", "."));
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
};

/** Combinaciones en el orden en que aparecen, cada una con sus tallas de menor a mayor. */
export function modelCombinations<T extends Variantish>(variants: T[]): Combination<T>[] {
  const combinations = new Map<string, Combination<T>>();
  for (const variant of variants) {
    const key = combinationKey(variant);
    const combination = combinations.get(key) ?? { key, color: variant.color, material: variant.material, sole: variant.sole, variants: [] };
    combination.variants.push(variant);
    combinations.set(key, combination);
  }
  for (const combination of combinations.values()) {
    combination.variants.sort((a, b) => sizeOrder(a.size) - sizeOrder(b.size) || (a.size ?? "").localeCompare(b.size ?? ""));
  }
  return [...combinations.values()];
}

const hasStock = (combination: Combination<Variantish>) => combination.variants.some((variant) => (variant.stockAvailable ?? 0) > 0);

/** La primera combinación con stock, o la primera si ninguna tiene. */
export function initialCombination<T extends Variantish>(combinations: Combination<T>[]) {
  return combinations.find(hasStock) ?? combinations[0];
}

/**
 * Valores de una propiedad. `exact` indica que existe con las otras dos propiedades de la combinación actual; si no,
 * elegirlo cambia también otra propiedad.
 */
export function attributeOptions<T extends Variantish>(combinations: Combination<T>[], current: Combination<T>, attribute: CombinationAttribute) {
  const others = COMBINATION_ATTRIBUTES.filter((item) => item !== attribute);
  const options = new Map<string, { value: string | null; exact: boolean }>();
  for (const combination of combinations) {
    const id = combination[attribute] ?? "";
    const exact = others.every((other) => combination[other] === current[other]);
    const option = options.get(id);
    options.set(id, { value: combination[attribute], exact: (option?.exact ?? false) || exact });
  }
  return [...options.values()];
}

/**
 * Combinación al elegir un valor: la que conserva las otras dos propiedades; si no existe, la que más conserva,
 * prefiriendo una con stock.
 */
export function chooseCombination<T extends Variantish>(combinations: Combination<T>[], current: Combination<T>, attribute: CombinationAttribute, value: string | null) {
  const candidates = combinations.filter((combination) => combination[attribute] === value);
  const others = COMBINATION_ATTRIBUTES.filter((item) => item !== attribute);
  const score = (combination: Combination<T>) =>
    others.filter((other) => combination[other] === current[other]).length * 2 + (hasStock(combination) ? 1 : 0);
  return candidates.reduce<Combination<T> | undefined>((best, combination) => (!best || score(combination) > score(best) ? combination : best), undefined) ?? current;
}

/** Stock total conocido de la combinación; null si ningún dato de stock es conocido. */
export function combinationStock(combination: Combination<Variantish>) {
  const known = combination.variants.filter((variant) => variant.stockAvailable !== null);
  return known.length ? known.reduce((total, variant) => total + (variant.stockAvailable ?? 0), 0) : null;
}
