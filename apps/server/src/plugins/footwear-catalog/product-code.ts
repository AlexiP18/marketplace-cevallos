/**
 * ECOMM-219: el código del modelo no se repite entre los productos de un almacén. Módulo puro, compartido por la ficha y
 * el servidor. Dos códigos son iguales aunque cambien las mayúsculas o los espacios: el almacenista los lee iguales.
 */
export const normalizeProductCode = (code: string | null | undefined) => (code ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

export const repeatedCodeMessage = (code: string, productName: string) =>
    `El código ${code.trim()} ya es de «${productName}». Escribe otro: cada producto del almacén lleva el suyo.`;

/** Código libre para la copia de un producto: «AS-02-copia», «AS-02-copia-2»… */
export function copyCode(code: string, used: ReadonlySet<string>) {
    const base = `${code.trim()}-copia`;
    let candidate = base;
    for (let index = 2; used.has(normalizeProductCode(candidate)); index++) candidate = `${base}-${index}`;
    return candidate;
}
