import { api, useQuery } from '@vendure/dashboard';
import type { PriceTax } from './variant-grid';

const priceTaxQuery = `query FootwearPriceTax { footwearPriceTax { ratePercent pricesIncludeTax categoryName } }`;

/** ECOMM-208: IVA del almacén activo, para mostrar el PVP y fijar el precio de las variantes. */
export function usePriceTax() {
    const query = useQuery({
        queryKey: ['footwear-price-tax'],
        queryFn: () => api.query(priceTaxQuery) as Promise<{ footwearPriceTax: PriceTax & { categoryName: string | null } }>,
        staleTime: 5 * 60 * 1000,
    });
    return { tax: query.data?.footwearPriceTax, isLoading: query.isLoading, isError: query.isError };
}
