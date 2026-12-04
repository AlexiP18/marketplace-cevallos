import { api, useChannel, useQuery } from '@vendure/dashboard';

export type Shelf = { id: string; code: string; description: string; active: boolean; pairs: number };
export type Stock = { variantId: string; sku: string; variantName: string; shelfId: string; shelfCode: string; onHand: number; allocated: number; available: number };
export type Unlocated = { variantId: string; sourceLocationId: string; sku: string; sourceName: string; onHand: number; allocated: number };
export type PickOrder = {
    id: string;
    code: string;
    state: string;
    /** ECOMM-149: fecha del pedido y cliente, para las tarjetas y el modal de escaneo. */
    placedAt?: string;
    customer?: { name: string; city: string; phone: string } | null;
    lines: Array<{
        id: string;
        variantId: string;
        sku: string;
        productName: string;
        productCode: string;
        variantName: string;
        quantity: number;
        scanned: number;
        unlocated: number;
        shelves: Array<{ shelfId: string; code: string; quantity: number; scanned: number }>;
        /** ECOMM-169: foto del calzado. */
        featuredAsset?: { preview: string } | null;
        /** ECOMM-180: talla, color, capellada y suela, para encontrar el par en la percha. */
        attributes?: { talla: string; color: string; capellada: string; suela: string } | null;
    }>;
};
export type KardexEntry = {
    id: string;
    createdAt: string;
    type: string;
    quantity: number;
    sku: string;
    modelCode?: string;
    locationCode: string;
    actorUserId?: string;
    actorName?: string;
    operation?: string;
    reason?: string;
    onHandAfter: number;
    allocatedAfter: number;
};
export type ScanLookup = { variantId: string; sku: string; variantName: string; source: 'LABEL_QR' | 'BARCODE' };

export const shelvesQuery = `query WarehouseShelves { warehouseShelves { id code description active pairs } }`;
export const inventoryQuery = `query WarehouseInventory($search: String) { warehouseInventory(search: $search) { variantId sku variantName shelfId shelfCode onHand allocated available } }`;
export const unlocatedQuery = `query WarehouseUnlocated { warehouseUnlocatedStock { variantId sourceLocationId sku sourceName onHand allocated } }`;
export const pickQuery = `query WarehousePickOrders { warehousePickOrders { id code state placedAt customer { name city phone } lines { id variantId sku productName productCode variantName quantity scanned unlocated shelves { shelfId code quantity scanned } featuredAsset { preview } attributes { talla color capellada suela } } } }`;
export const kardexQuery = `query WarehouseKardex($filter: WarehouseKardexFilter) { warehouseKardex(filter: $filter) { totalItems items { id createdAt type quantity sku modelCode locationCode actorUserId actorName operation reason onHandAfter allocatedAfter } } }`;
export const actorsQuery = `query WarehouseKardexActors { warehouseKardexActors { id name } }`;
export const createShelfMutation = `mutation CreateWarehouseShelf($input: CreateWarehouseShelfInput!) { createWarehouseShelf(input: $input) { id } }`;
export const receiveMutation = `mutation ReceiveWarehouseStock($input: WarehouseStockInput!) { receiveWarehouseStock(input: $input) { variantId onHand } }`;
export const placeMutation = `mutation PlaceWarehouseStock($input: WarehousePlacementInput!) { placeWarehouseStock(input: $input) { variantId onHand } }`;
export const moveMutation = `mutation MoveWarehouseStock($input: WarehouseMoveInput!) { moveWarehouseStock(input: $input) { variantId onHand } }`;
export const adjustMutation = `mutation AdjustWarehouseStock($input: WarehouseStockInput!) { adjustWarehouseStock(input: $input) { variantId onHand } }`;
export const scanMutation = `mutation ScanWarehousePair($input: WarehouseScanInput!) { scanWarehousePair(input: $input) { id scanned expected shelfCode } }`;
export const variantsQuery = `query WarehouseVariantSearch($search: String!) { productVariants(options: { take: 30, filter: { sku: { contains: $search } } }) { items { id sku name } } }`;
export const scanLookupQuery = `query WarehouseScanLookup($code: String!) { warehouseScanLookup(code: $code) { variantId sku variantName source } }`;

export const fieldClass = 'h-9 w-full rounded-md border bg-background px-3 text-sm';

/** Variante del almacén para un QR individual o un código de barras leído con la cámara o un lector. */
export async function lookupScan(code: string) {
    return (await api.query(scanLookupQuery, { code }) as { warehouseScanLookup: ScanLookup }).warehouseScanLookup;
}

export function messageOf(error: unknown) {
    return error instanceof Error ? error.message.replace(/^GraphQL Request Error:\s*/i, '') : 'No se pudo completar la operación.';
}

export function useWarehouseQuery<T>(key: string, query: string, variables?: Record<string, unknown>) {
    const { activeChannel } = useChannel();
    return useQuery({ queryKey: [key, activeChannel?.id, variables], queryFn: () => api.query<T>(query, variables) });
}
