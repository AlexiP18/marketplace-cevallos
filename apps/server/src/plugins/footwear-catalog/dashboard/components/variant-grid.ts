/**
 * Precio de una variante según las reglas de su ficha. ECOMM-239: la fórmula vive en `footwear-catalog/pricing.ts`, que
 * también usa el servidor. La tabla de combinaciones está en `shared/variant-grid.ts` desde ECOMM-216, porque también la
 * usa Bodega.
 */
export * from '../../../shared/variant-grid';
export * from '../../pricing';
