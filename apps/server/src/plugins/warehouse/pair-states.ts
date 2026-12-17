import type { PairState } from './entities/warehouse-pair.entity';
import { normalizeScannedCode } from '../shared/scanned-code';
import { parseShortBarcode } from '../shared/box-barcode';

/**
 * ECOMM-200 y ECOMM-201: transiciones permitidas de un par. Cada cambio exige además un evento en el historial y, cuando
 * cambia el stock de Vendure, el asiento del kardex en la misma transacción.
 *
 *   EN_RECEPCION -> EN_PERCHA                 ubicar el par escaneando su QR y la percha
 *   EN_PERCHA    -> EN_PERCHA (otra percha)   trasladar sin entradas ni salidas del stock global
 *   EN_PERCHA    -> ALISTADO                  alistar el par para una línea de pedido
 *   ALISTADO     -> EN_PERCHA                 liberar el par al cancelarse el pedido
 *   ALISTADO     -> DESPACHADO                el despacho (Fulfillment enviado) lo saca del almacén
 *   EN_PERCHA    -> DESPACHADO                par que sale en un cambio de talla (−1 en la percha)
 *   *            -> CUARENTENA, DANADO, IMPAR aislar el par en la ubicación de cuarentena (no se vende)
 *   aislado      -> EN_PERCHA o ANULADO       volver a una percha o darlo de baja (−1)
 *   EN_PERCHA    -> PERDIDO                   baja por pérdida (−1), por ejemplo tras un conteo
 *   PERDIDO      -> EN_PERCHA                 el par apareció (+1 en la percha)
 *   DESPACHADO   -> EN_PERCHA o aislado       devolución del comprador (+1)
 */
export const PAIR_TRANSITIONS: Record<PairState, readonly PairState[]> = {
    EN_RECEPCION: ['EN_PERCHA', 'CUARENTENA', 'DANADO', 'IMPAR', 'ANULADO'],
    EN_PERCHA: ['EN_PERCHA', 'ALISTADO', 'DESPACHADO', 'CUARENTENA', 'DANADO', 'IMPAR', 'PERDIDO'],
    ALISTADO: ['EN_PERCHA', 'DESPACHADO'],
    DESPACHADO: ['EN_PERCHA', 'CUARENTENA', 'DANADO', 'IMPAR'],
    CUARENTENA: ['EN_PERCHA', 'DANADO', 'IMPAR', 'ANULADO'],
    DANADO: ['EN_PERCHA', 'CUARENTENA', 'IMPAR', 'ANULADO'],
    IMPAR: ['EN_PERCHA', 'CUARENTENA', 'DANADO', 'ANULADO'],
    PERDIDO: ['EN_PERCHA'],
    ANULADO: [],
};

/** Estados de un par aislado en la ubicación de cuarentena. */
export const ISOLATED_STATES = ['CUARENTENA', 'DANADO', 'IMPAR'] as const satisfies readonly PairState[];
export type IsolatedState = typeof ISOLATED_STATES[number];
export function isIsolated(state: PairState): state is IsolatedState {
    return (ISOLATED_STATES as readonly PairState[]).includes(state);
}

/** Estados de un par que sigue dentro del almacén: respaldan el stock físico de su ubicación en Vendure. */
export const IN_STOCK_STATES = ['EN_RECEPCION', 'EN_PERCHA', 'ALISTADO', 'CUARENTENA', 'DANADO', 'IMPAR'] as const satisfies readonly PairState[];
/** Lista SQL de esos estados, para las consultas que cuentan pares por ubicación. */
export const IN_STOCK_SQL = IN_STOCK_STATES.map(state => `'${state}'`).join(', ');

export function canTransition(from: PairState, to: PairState) {
    return PAIR_TRANSITIONS[from].includes(to);
}

/** Solo un par en percha puede venderse: el de recepción todavía no tiene ubicación, el alistado ya tiene dueño y el aislado no se vende. */
export function isSellableState(state: PairState) {
    return state === 'EN_PERCHA';
}

/** Los pares que siguen dentro del almacén son los que respaldan el stock físico de Vendure. */
export function countsInStock(state: PairState) {
    return (IN_STOCK_STATES as readonly PairState[]).includes(state);
}

export const PAIR_STATE_LABEL: Record<PairState, string> = {
    EN_RECEPCION: 'en recepción',
    EN_PERCHA: 'en percha',
    ALISTADO: 'alistado para un pedido',
    DESPACHADO: 'despachado',
    CUARENTENA: 'en cuarentena',
    DANADO: 'dañado',
    IMPAR: 'impar',
    PERDIDO: 'perdido',
    ANULADO: 'anulado',
};

/** Qué hacer con un par que no está en percha cuando se intenta alistar o trasladar. */
export function pairStateAdvice(state: PairState) {
    switch (state) {
        case 'EN_RECEPCION': return 'Está en recepción: ubícalo primero en una percha escaneando su QR y el código de la percha.';
        case 'ALISTADO': return 'Ya está alistado para un pedido.';
        case 'DESPACHADO': return 'Ya fue despachado. Si el comprador lo devolvió, regístralo en «Control de pares».';
        case 'CUARENTENA': case 'DANADO': case 'IMPAR': return `Está ${PAIR_STATE_LABEL[state]}: un administrador debe devolverlo a una percha en «Control de pares».`;
        case 'PERDIDO': return 'Está registrado como perdido: un administrador puede recuperarlo escaneándolo con su percha.';
        case 'ANULADO': return 'Fue dado de baja y ya no se puede usar.';
        default: return '';
    }
}

/** Una etiqueta impresa sin ingreso, o de stock anterior, no tiene un par que ubicar. */
export const LABEL_WITHOUT_PAIR = 'Esta etiqueta no tiene un par registrado en Bodega: se imprimió sin un ingreso o es de stock anterior. Serializa ese stock en «Pares sin QR» y usa las etiquetas nuevas.';

/**
 * ECOMM-214: por qué un par no se puede llevar a una percha; vacío si se puede. Lo usan la ubicación y la lectura previa,
 * así la pantalla rechaza la caja al leerla y no al guardar.
 */
export function placementBlock(state: PairState, admin: boolean) {
    if (state === 'EN_RECEPCION' || state === 'EN_PERCHA') return '';
    if (isIsolated(state) || state === 'PERDIDO') return admin ? '' : `Este par está ${state === 'PERDIDO' ? 'registrado como perdido' : 'aislado'}: solo un administrador puede devolverlo a una percha.`;
    return `No se puede ubicar este par. ${pairStateAdvice(state)}`;
}

/** Código escaneable de una percha: `SBS1:` más un UUID v4. */
export const SHELF_CODE_PATTERN = /^SBS1:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

/** Lo leído en una percha: el QR `SBS1:` o, como alternativa tecleada, el código visible (`P-A01`). */
export function parseShelfScan(value: string): { scanCode: string } | { code: string } | { id: number } {
    // ECOMM-202: corrige la lectura de un lector USB con el teclado latinoamericano (`SBS1Ñ…`).
    const raw = normalizeScannedCode(value);
    // ECOMM-207: el código de barras corto de la etiqueta de la percha (`SBP`).
    const short = parseShortBarcode(raw);
    if (short?.kind === 'shelf') return { id: short.id };
    if (/^sbs1:/i.test(raw)) {
        return { scanCode: `SBS1:${raw.slice(5).toLowerCase()}` };
    }
    return { code: raw.toUpperCase() };
}
