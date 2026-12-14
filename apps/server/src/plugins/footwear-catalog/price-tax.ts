/** ECOMM-219: reglas del porcentaje del IVA. Módulo puro, compartido por la página del IVA y el servidor. */
export const isValidRate = (rate: number) => Number.isFinite(rate) && rate >= 0 && rate <= 100 && Math.abs(rate * 100 - Math.round(rate * 100)) < 1e-6;

/** «12,5» o «12.5» a número; `null` si no es un porcentaje válido. */
export function parseRate(text: string): number | null {
    const value = text.trim().replace(',', '.');
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(value)) return null;
    const rate = Number(value);
    return isValidRate(rate) ? rate : null;
}

/** Cambia el porcentaje escrito en un nombre, como «IVA General (15%)». Un nombre sin porcentaje queda igual. */
export const changedRateName = (name: string, rate: number) => name.replace(/\d+(?:[.,]\d+)?(\s*%)/, `${rate}$1`);

/** PVP de una variante con la tasa nueva si su precio sin IVA se mantiene. En centavos; el servidor usa la misma cuenta. */
export function repricedPvp(pvp: number, previousRate: number, nextRate: number) {
    const net = Math.round(pvp * 100 / (100 + previousRate));
    return Math.round(net * (100 + nextRate) / 100);
}
