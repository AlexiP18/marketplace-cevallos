import { ECUADOR_PROVINCES as REGIONS } from '../marketplace/ecuador-regions';
import { normalizePlace } from './shipping-rules';

/**
 * ECOMM-150: cantones de cada provincia para la calculadora y la cobertura de la entrega propia. Usa la lista de
 * direcciones de Marketplace (ECOMM-122, la misma del checkout), con la clave de provincia de `shipping-rules`. Es un
 * módulo de datos puro: lo usan el servidor y el dashboard.
 */
export const CANTONS_BY_PROVINCE: Record<string, string[]> = Object.fromEntries(REGIONS.map(region => [normalizePlace(region.name), [...region.cities].sort((a, b) => a.localeCompare(b, 'es'))]));

export const cantonsOf = (province: string) => CANTONS_BY_PROVINCE[normalizePlace(province)] ?? [];
