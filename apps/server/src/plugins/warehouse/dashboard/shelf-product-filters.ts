import type { ShelfProduct } from './warehouse-queries';

/** ECOMM-214: filtros de la tabla de productos de una percha. */
export type ShelfProductFilters = { search: string; talla: string; color: string; capellada: string; suela: string; level: string; status: '' | 'picked' | 'relocation' };
export const NO_SHELF_FILTERS: ShelfProductFilters = { search: '', talla: '', color: '', capellada: '', suela: '', level: '', status: '' };
export const ATTRIBUTE_FILTERS = [['talla', 'Número'], ['color', 'Color'], ['capellada', 'Capellada'], ['suela', 'Suela']] as const;

const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Valores que tienen las cajas de la percha, para que ningún filtro lleve a una tabla vacía por sí solo. */
export function shelfFilterOptions(rows: readonly ShelfProduct[]) {
    const values = (key: typeof ATTRIBUTE_FILTERS[number][0]) => [...new Set(rows.map(row => row.product?.attributes[key] ?? '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    return {
        talla: values('talla'), color: values('color'), capellada: values('capellada'), suela: values('suela'),
        levels: [...new Set(rows.map(row => row.level).filter(level => level != null))].sort((a, b) => a - b),
        picked: rows.some(row => row.picked > 0), relocation: rows.some(row => row.relocation > 0),
    };
}

export function filterShelfProducts<T extends ShelfProduct>(rows: readonly T[], filters: ShelfProductFilters) {
    const words = normalize(filters.search).split(/\s+/).filter(Boolean);
    return rows.filter(row => {
        const product = row.product;
        if (ATTRIBUTE_FILTERS.some(([key]) => filters[key] && product?.attributes[key] !== filters[key])) return false;
        if (filters.level && String(row.level) !== filters.level) return false;
        if (filters.status && !row[filters.status]) return false;
        const text = normalize([row.sku, row.variantName, product?.productName, product?.productCode, ...Object.values(product?.attributes ?? {})].join(' '));
        return words.every(word => text.includes(word));
    });
}

export const activeShelfFilters = (filters: ShelfProductFilters) => Object.entries(filters).filter(([, value]) => value.trim()).length;
