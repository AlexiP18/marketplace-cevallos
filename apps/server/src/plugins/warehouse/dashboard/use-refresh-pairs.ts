import { useChannel, useQueryClient } from '@vendure/dashboard';

/** Consultas que cambian cuando un par cambia de ubicación o se crea un ingreso. */
export const PAIR_QUERY_KEYS = ['warehouse-inventory', 'warehouse-shelves', 'warehouse-kardex', 'warehouse-receipts', 'warehouse-serialization', 'warehouse-picking', 'warehouse-relocation', 'warehouse-shelf-map', 'warehouse-shelf-products', 'warehouse-movable', 'warehouse-receipt-grid', 'warehouse-pairs', 'warehouse-pending', 'warehouse-unlocated'];

export function useRefreshPairs() {
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    return () => Promise.all(PAIR_QUERY_KEYS.map(key => client.invalidateQueries({ queryKey: [key, activeChannel?.id] })));
}
