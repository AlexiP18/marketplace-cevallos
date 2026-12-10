/** ECOMM-201: consultas y tipos de «Control de pares» (incidencias, devoluciones y conteo cíclico). */

export type PairEventRecord = { type: string; fromState: string | null; toState: string | null; location: string | null; note: string; orderCode: string | null; createdAt: string };
export type PairInfo = { code: string; variantId: string; sku: string; variantName: string; state: string; stateLabel: string; location: string | null; orderCode: string | null; events: PairEventRecord[];
    /** ECOMM-205: posición en la percha, tarea por reubicar y fechas del pedido y del despacho. */
    position: string; relocationPending: boolean; orderPlacedAt: string | null; dispatchedAt: string | null };
export type PairChange = { code: string; sku: string; state: string; location: string | null; repeated: boolean; message: string };
export type IsolatedPair = { code: string; sku: string; variantName: string; state: string; since: string; note: string };
export type CountLine = { code: string; sku: string; state: string | null; location: string | null; action: 'CONTADO' | 'FALTA' | 'MOVER' | 'ENCONTRADO' | 'REVISAR' };
export type WarehouseCount = {
    id: string; shelfId: string; shelfCode: string; /** ECOMM-205 */ shelfScanCode: string; state: 'ABIERTO' | 'APLICADO' | 'ANULADO'; createdAt: string; closedAt: string | null;
    scanned: number; expected: number; counted: number; missing: CountLine[]; extra: CountLine[]; unserialized: Array<{ sku: string; pending: number }>; result: string | null;
};
export type CountResult = { lost: string[]; moved: string[]; found: string[]; skipped: Array<{ code: string; reason: string }> };

const change = 'code sku state location repeated message';
const count = 'id shelfId shelfCode shelfScanCode state createdAt closedAt scanned expected counted missing { code sku state location action } extra { code sku state location action } unserialized { sku pending } result';

export const pairInfoQuery = `query WarehousePair($code: String!) { warehousePair(code: $code) { code variantId sku variantName state stateLabel location orderCode position relocationPending orderPlacedAt dispatchedAt events { type fromState toState location note orderCode createdAt } } }`;
export const isolatedPairsQuery = `query WarehouseIsolatedPairs { warehouseIsolatedPairs { code sku variantName state since note } }`;
export const isolateMutation = `mutation IsolateWarehousePair($input: WarehouseIsolatePairInput!) { isolateWarehousePair(input: $input) { ${change} } }`;
export const writeOffMutation = `mutation WriteOffWarehousePair($input: WarehouseWriteOffPairInput!) { writeOffWarehousePair(input: $input) { ${change} } }`;
export const returnMutation = `mutation ReturnWarehousePair($input: WarehouseReturnPairInput!) { returnWarehousePair(input: $input) { returned { ${change} } replacement { ${change} } } }`;
export const countsQuery = `query WarehouseCounts { warehouseCounts { ${count} } }`;
export const countQuery = `query WarehouseCount($id: ID!) { warehouseCount(id: $id) { ${count} } }`;
export const startCountMutation = `mutation StartWarehouseCount($shelfId: ID!) { startWarehouseCount(shelfId: $shelfId) { ${count} } }`;
export const scanCountMutation = `mutation ScanWarehouseCount($countId: ID!, $code: String!) { scanWarehouseCount(countId: $countId, code: $code) { repeated scanned line { code sku state location action } } }`;
export const cancelCountMutation = `mutation CancelWarehouseCount($id: ID!) { cancelWarehouseCount(id: $id) { ${count} } }`;
export const applyCountMutation = `mutation ApplyWarehouseCount($id: ID!) { applyWarehouseCount(id: $id) { ${count} } }`;

/** ECOMM-202: QR nuevos tras un reemplazo; `batchId` se imprime desde Etiquetas. */
export type RelabelResult = { batchId: string; variantId: string; sku: string; codes: string[]; repeated: boolean; message: string };
export type ShelfPairs = { shelfId: string; shelfCode: string; variantId: string; sku: string; registered: number };
const relabel = 'batchId variantId sku codes repeated message';
export const replaceLabelMutation = `mutation ReplaceWarehousePairLabel($input: WarehouseReplaceLabelInput!) { replaceWarehousePairLabel(input: $input) { ${relabel} } }`;
export const replaceUnreadableMutation = `mutation ReplaceUnreadableWarehouseLabels($input: WarehouseReplaceUnreadableInput!) { replaceUnreadableWarehouseLabels(input: $input) { ${relabel} } }`;
export const shelfPairsQuery = `query WarehouseShelfPairs($shelf: String!, $variantId: ID!) { warehouseShelfPairs(shelf: $shelf, variantId: $variantId) { shelfId shelfCode variantId sku registered } }`;
/** Estados en los que un par puede cambiar de QR (en el almacén y sin un pedido que use su QR). */
export const RELABEL_STATES = ['EN_RECEPCION', 'EN_PERCHA', 'CUARENTENA', 'DANADO', 'IMPAR'];

export const ISOLATION_OPTIONS = [
    { value: 'CUARENTENA', label: 'Cuarentena (por revisar)' },
    { value: 'DANADO', label: 'Dañado' },
    { value: 'IMPAR', label: 'Impar (falta un zapato)' },
] as const;

export const STATE_TEXT: Record<string, string> = {
    EN_RECEPCION: 'En recepción', EN_PERCHA: 'En percha', ALISTADO: 'Alistado', DESPACHADO: 'Despachado', CUARENTENA: 'En cuarentena',
    DANADO: 'Dañado', IMPAR: 'Impar', PERDIDO: 'Perdido', ANULADO: 'Anulado', SIN_PAR: 'Sin par registrado',
};

/** Tono del distintivo de estado; el texto siempre acompaña al color. */
export function stateTone(state: string | null) {
    if (state === 'EN_PERCHA') return 'border-emerald-600/50 bg-emerald-600/10';
    if (state === 'CUARENTENA' || state === 'DANADO' || state === 'IMPAR' || state === 'EN_RECEPCION') return 'border-amber-500/60 bg-amber-500/10';
    if (state === 'PERDIDO' || state === 'ANULADO') return 'border-destructive/50 bg-destructive/10';
    return 'border-border bg-muted/50';
}

export const EVENT_TEXT: Record<string, string> = {
    RECIBIDO: 'Recibido', SERIALIZADO: 'QR asignado', UBICADO: 'Ubicado', TRASLADADO: 'Trasladado', ALISTADO: 'Alistado', LIBERADO: 'Liberado del pedido',
    DESPACHADO: 'Despachado', AISLADO: 'Aislado', RECLASIFICADO: 'Reclasificado', REUBICADO: 'Vuelto a percha', BAJA: 'Anulado', PERDIDO: 'Perdido',
    ENCONTRADO: 'Encontrado', DEVUELTO: 'Devuelto', CAMBIO: 'Salió por cambio', QR_REEMPLAZADO: 'QR reemplazado',
    // ECOMM-205
    POSICION: 'Cambió de posición', IMPRESO: 'Etiquetas impresas', REIMPRESO: 'Etiquetas reimpresas',
};

export const COUNT_ACTION_TEXT: Record<CountLine['action'], string> = {
    CONTADO: 'Contado', FALTA: 'Falta: se registrará como perdido', MOVER: 'Estaba en otra ubicación: se trasladará aquí',
    ENCONTRADO: 'Estaba perdido: vuelve a sumar aquí', REVISAR: 'Revisar: no se cambia al aplicar',
};
