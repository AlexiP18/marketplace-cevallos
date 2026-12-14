import { api, useChannel, useQuery } from '@vendure/dashboard';
import { useEffect, useState } from 'react';
import { normalizeProductCode } from '../../product-code';

const conflictQuery = `query FootwearProductCodeConflict($code: String!, $productId: ID) { footwearProductCodeConflict(code: $code, productId: $productId) { id name } }`;
type Conflict = { id: string; name: string };

/**
 * ECOMM-219: producto del almacén que ya usa el código escrito. Espera a que el almacenista deje de escribir. Lo usan el
 * campo, que muestra el aviso, y el guardado de la ficha, que se detiene; la consulta es una sola para los dos.
 */
export function useProductCodeConflict(code: string | null | undefined, productId: string | undefined) {
    const { activeChannel } = useChannel();
    const normalized = normalizeProductCode(code);
    const [settled, setSettled] = useState(normalized);
    useEffect(() => {
        const timer = window.setTimeout(() => setSettled(normalized), 350);
        return () => window.clearTimeout(timer);
    }, [normalized]);
    const query = useQuery({
        queryKey: ['footwear-product-code-conflict', activeChannel?.id, settled, productId],
        queryFn: () => api.query(conflictQuery, { code: settled, productId }) as Promise<{ footwearProductCodeConflict: Conflict | null }>,
        enabled: Boolean(settled),
        staleTime: 0,
    });
    const current = settled === normalized && Boolean(normalized);
    return { conflict: current ? query.data?.footwearProductCodeConflict ?? null : null, checking: Boolean(normalized) && (!current || query.isFetching) };
}
