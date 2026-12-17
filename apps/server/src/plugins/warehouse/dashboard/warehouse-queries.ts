import { api, useChannel, useQuery } from '@vendure/dashboard';
import { parseShortBarcode } from '../../shared/box-barcode';
import type { ProductInfo } from './product-info';

export type Shelf = { id: string; code: string; description: string; active: boolean; /** Ubicación de stock de la percha. */ stockLocationId?: string; pairs: number; /** ECOMM-200: contenido del QR de la percha. */ scanCode: string;
    /** ECOMM-205: niveles (el 1 es el de abajo) y columnas de cada nivel; vacío si ningún nivel tiene columnas. */ levels: number; columnsPerLevel: number[] };
/** ECOMM-200: resultado de un ingreso o una serialización. */
export type ReceiptResult = { variantId: string; shelfCode: string; onHand: number; receiptId?: string | null; labelBatchId?: string | null; pairs?: number | null; repeated?: boolean | null; /** ECOMM-221: su orden de ingreso. */ orderId?: string | null };
export type PairPlacement = { code: string; variantId: string; sku: string; shelfCode: string; /** ECOMM-205: «N2-C3». */ position: string; state: string; alreadyThere: boolean; /** ECOMM-212 */ product: ProductInfo | null };
/** ECOMM-205: pares en percha de una variante en una posición, para el recorrido de alistamiento. */
export type PickPosition = { shelfId: string; shelfCode: string; code: string; pairs: number; relocation: number };
export type RelocationTask = { code: string; sku: string; variantName: string; shelfCode: string; position: string; since: string; orderCode: string };
export type ShelfCell = { shelfId: string; level: number | null; column: number | null; pairs: number; picked: number; relocation: number };
/** ECOMM-209: cajas con QR de una variante en una posición de la percha. */
export type ShelfProduct = { variantId: string; sku: string; variantName: string; level: number | null; column: number | null; pairs: number; picked: number; relocation: number; product: ProductInfo | null };
export type PairListItem = { code: string; sku: string; variantName: string; state: string; location: string | null; position: string; relocationPending: boolean; updatedAt: string };
export type SerializationRow = { shelfId: string; shelfCode: string; variantId: string; sku: string; variantName: string; onHand: number; serialized: number; pending: number; /** ECOMM-243 */ product?: ProductInfo | null };
export type ReceiptRecord = { /** ECOMM-223 */ unprinted: number; id: string; createdAt: string; kind: 'INGRESO' | 'SERIALIZACION'; variantId: string; sku: string; quantity: number; labelBatchId: string; reason: string; located: number;
    /** ECOMM-205: veces que se imprimieron sus etiquetas, y la última impresión. */ prints: number; lastPrintedAt?: string | null; lastPrintedBy?: string | null;
    /** ECOMM-212: pares rechazados o anulados, y el ingreso unido del que forma parte. */ annulled: number; groupId: string | null; groupName: string | null; /** ECOMM-221 */ orderNumber: number; product: ProductInfo | null };
export type ReceptionStock = { variantId: string; sku: string; count: number };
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
        /** ECOMM-205: pares de la variante por reubicar y posiciones en sus perchas, en orden de recorrido. */
        relocationPending?: number;
        positions?: PickPosition[];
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
    reasonCode?: string | null;
    onHandAfter: number;
    allocatedAfter: number;
    /** ECOMM-226: número del movimiento en el almacén, tipo, área, y de dónde a dónde va. */
    sequence: number;
    kind: string;
    area: string;
    origin: string;
    destination: string;
};
export type ScanLookup = { variantId: string; sku: string; variantName: string; source: 'LABEL_QR' | 'BARCODE'; pairState?: string | null; pairShelfCode?: string | null; /** ECOMM-207: QR de la caja leída, por su QR o su código de barras. */ pairCode?: string | null;
    /** ECOMM-214: posición y ficha de la caja, y por qué no se puede llevar a una percha (vacío si se puede). */ pairPosition?: string | null; relocationPending?: boolean; product?: ProductInfo | null; placementError?: string | null };

/** ECOMM-212: campos de la ficha del calzado. */
const productFields = `product { variantId sku productId productName productCode variantName attributes { talla color capellada suela } colorCodes featuredAsset { preview } }`;

export const shelvesQuery = `query WarehouseShelves { warehouseShelves { id code description active stockLocationId pairs scanCode levels columnsPerLevel } }`;
export const inventoryQuery = `query WarehouseInventory($search: String) { warehouseInventory(search: $search) { variantId sku variantName shelfId shelfCode onHand allocated available } }`;
export const unlocatedQuery = `query WarehouseUnlocated { warehouseUnlocatedStock { variantId sourceLocationId sku sourceName onHand allocated } }`;
export const pickQuery = `query WarehousePickOrders { warehousePickOrders { id code state placedAt customer { name city phone } lines { id variantId sku productName productCode variantName quantity scanned unlocated relocationPending positions { shelfId shelfCode code pairs relocation } shelves { shelfId code quantity scanned } featuredAsset { preview } attributes { talla color capellada suela } } } }`;
export const kardexQuery = `query WarehouseKardex($filter: WarehouseKardexFilter) { warehouseKardex(filter: $filter) { totalItems areaCounts { area count } items { id sequence createdAt type kind area quantity sku modelCode locationCode origin destination actorUserId actorName operation reason reasonCode onHandAfter allocatedAfter } } }`;
export const actorsQuery = `query WarehouseKardexActors { warehouseKardexActors { id name } }`;
export const createShelfMutation = `mutation CreateWarehouseShelf($input: CreateWarehouseShelfInput!) { createWarehouseShelf(input: $input) { id } }`;
export const updateShelfMutation = `mutation UpdateWarehouseShelf($input: UpdateWarehouseShelfInput!) { updateWarehouseShelf(input: $input) { id levels columnsPerLevel description } }`;
export const shelfMapQuery = `query WarehouseShelfMap { warehouseShelfMap { shelves { id code description active pairs scanCode levels columnsPerLevel } cells { shelfId level column pairs picked relocation } } }`;
/** ECOMM-224: rangos de talla y demás valores del taller, para filtrar la percha por rango de número. */
export const workshopVocabularyQuery = `query WarehouseWorkshopVocabulary { workshopCatalogValues { id kind value label sizeFrom sizeTo hidden removed colorCode } }`;
export const shelfProductsQuery = `query WarehouseShelfProducts($shelfId: ID!) { warehouseShelfProducts(shelfId: $shelfId) { variantId sku variantName level column pairs picked relocation ${productFields} } }`;
export const pairsQuery = `query WarehousePairs($filter: WarehousePairFilter) { warehousePairs(filter: $filter) { totalItems items { code sku variantName state location position relocationPending updatedAt } } }`;
export const relocationTasksQuery = `query WarehouseRelocationTasks { warehouseRelocationTasks { code sku variantName shelfCode position since orderCode } }`;
export const receiveMutation = `mutation ReceiveWarehouseStock($input: WarehouseReceiveInput!) { receiveWarehouseStock(input: $input) { variantId shelfCode onHand receiptId labelBatchId pairs repeated orderId } }`;
export const serializeMutation = `mutation SerializeWarehouseStock($input: WarehouseSerializeInput!) { serializeWarehouseStock(input: $input) { variantId shelfCode onHand receiptId labelBatchId pairs repeated } }`;
export const placePairMutation = `mutation PlaceWarehousePair($input: WarehousePlacePairInput!) { placeWarehousePair(input: $input) { code variantId sku shelfCode position state alreadyThere ${productFields} } }`;
export const serializationQuery = `query WarehouseSerializationPending { warehouseSerializationPending { shelfId shelfCode variantId sku variantName onHand serialized pending ${productFields} } }`;
export const receiptsQuery = `query WarehouseReceipts($take: Int) { warehouseReceipts(take: $take) { receipts { id createdAt kind variantId sku quantity labelBatchId reason located annulled unprinted groupId groupName orderNumber prints lastPrintedAt lastPrintedBy ${productFields} } inReception { variantId sku count } } }`;
export const pendingReceptionQuery = `query WarehousePendingReception { warehousePendingReception { receipts { id createdAt variantId sku quantity pending unprinted labelBatchId reason groupId groupName orderNumber ${productFields} } legacy { variantId sourceLocationId sku sourceName onHand allocated ${productFields} } } }`;
export const rejectPendingMutation = `mutation RejectWarehousePending($input: RejectWarehousePendingInput!) { rejectWarehousePending(input: $input) { pairs } }`;
export const mergeReceiptsMutation = `mutation MergeWarehouseReceipts($input: MergeWarehouseReceiptsInput!) { mergeWarehouseReceipts(input: $input) { groupId groupName receipts } }`;
export const placeMutation = `mutation PlaceWarehouseStock($input: WarehousePlacementInput!) { placeWarehouseStock(input: $input) { variantId onHand } }`;
/** ECOMM-216: cajas de una percha que se pueden trasladar, y su traslado a otra posición. */
export const movableStockQuery = `query WarehouseMovableStock($shelfId: ID!) { warehouseMovableStock(shelfId: $shelfId) { variantId sku level column codes free ${productFields} } }`;
export const moveBoxesMutation = `mutation MoveWarehouseBoxes($input: WarehouseMoveBoxesInput!) { moveWarehouseBoxes(input: $input) { boxes shelfCode position } }`;
export const adjustMutation = `mutation AdjustWarehouseStock($input: WarehouseStockInput!) { adjustWarehouseStock(input: $input) { variantId onHand } }`;
export const scanMutation = `mutation ScanWarehousePair($input: WarehouseScanInput!) { scanWarehousePair(input: $input) { id scanned expected shelfCode repeated } }`;
/** ECOMM-214: productos del almacén por nombre, código o SKU, y las opciones y variantes del elegido (contrato de Catálogo). */
export const choiceProductsQuery = `query WarehouseChoiceProducts($search: String!) { products(options: { take: 30, sort: { updatedAt: DESC }, filter: { _or: [{ name: { contains: $search } }, { codigo: { contains: $search } }, { sku: { contains: $search } }] } }) { items { id name customFields { codigo } featuredAsset { preview } } } }`;
/** ECOMM-216: lo mismo con el stock de cada variante y los rangos de talla del almacén, para la tabla de «Ingreso del taller». */
export const receiptGridQuery = `query WarehouseReceiptGrid($productId: ID!) { warehouseReceivedVariants(productId: $productId) product(id: $productId) { id optionGroups { id code options { id name customFields { colores { nombre codigo } } } } } footwearVariantGrid(productId: $productId) { id sku optionIds colorCodes stockLevels { stockLocationId stockOnHand stockAllocated } } workshopCatalogValues { id kind value label sizeFrom sizeTo hidden removed colorCode } }`;
export const scanLookupQuery = `query WarehouseScanLookup($code: String!) { warehouseScanLookup(code: $code) { variantId sku variantName source pairState pairShelfCode pairCode pairPosition relocationPending placementError ${productFields} } }`;

export const fieldClass = 'h-9 w-full rounded-md border bg-background px-3 text-sm';

/** Variante del almacén para un QR individual o un código de barras leído con la cámara o un lector. */
export async function lookupScan(code: string) {
    return (await api.query(scanLookupQuery, { code }) as { warehouseScanLookup: ScanLookup }).warehouseScanLookup;
}

/**
 * ECOMM-200: clave de una solicitud que cambia stock. Se crea una por envío y se conserva si falla, para que el
 * reintento no sume dos veces; tras un envío correcto se usa otra.
 */
export function newRequestKey() {
    return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Parámetros del enlace a Etiquetas para imprimir los QR de un ingreso (los mismos códigos, sin crear nuevos). */
export function reprintSearch(receipt: { labelBatchId: string; variantId: string; pairs: number }, reprint = false) {
    return { lote: receipt.labelBatchId, variante: receipt.variantId, pares: String(receipt.pairs), ...(reprint ? { reimprimir: '1' } : {}) };
}

/**
 * ECOMM-205: percha de lo leído o tecleado en el campo de percha: su QR (`SBS1:`) o su código visible. `undefined` si
 * no está en la lista (el servidor dará el error).
 */
export function shelfFromInput(shelves: Shelf[], value: string) {
    const text = value.trim();
    if (!text) return undefined;
    // ECOMM-207: el código de barras de la etiqueta de la percha (`SBP`) lleva su id.
    const short = parseShortBarcode(text);
    if (short?.kind === 'shelf') return shelves.find(shelf => String(shelf.id) === String(short.id));
    return shelves.find(shelf => shelf.scanCode.toLowerCase() === text.toLowerCase() || shelf.code === text.toUpperCase());
}

export function messageOf(error: unknown) {
    return error instanceof Error ? error.message.replace(/^GraphQL Request Error:\s*/i, '') : 'No se pudo completar la operación.';
}

export function useWarehouseQuery<T>(key: string, query: string, variables?: Record<string, unknown>, enabled = true) {
    const { activeChannel } = useChannel();
    return useQuery({ queryKey: [key, activeChannel?.id, variables], queryFn: () => api.query<T>(query, variables), enabled });
}
