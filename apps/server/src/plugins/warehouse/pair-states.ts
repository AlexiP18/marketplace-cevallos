import type { PairState } from './entities/warehouse-pair.entity';

/**
 * ECOMM-200: transiciones permitidas de un par (Fase 1). Cada cambio exige además un evento en el historial y, cuando
 * cambia el stock vendible de Vendure, el asiento del kardex en la misma transacción.
 *
 *   EN_RECEPCION -> EN_PERCHA                 ubicar el par escaneando su QR y la percha
 *   EN_PERCHA    -> EN_PERCHA (otra percha)   trasladar sin entradas ni salidas del stock global
 *   EN_PERCHA    -> ALISTADO                  alistar el par para una línea de pedido
 *   ALISTADO     -> EN_PERCHA                 liberar el par al cancelarse el pedido
 *   ALISTADO     -> DESPACHADO                el despacho (Fulfillment enviado) lo saca del almacén
 */
export const PAIR_TRANSITIONS: Record<PairState, readonly PairState[]> = {
    EN_RECEPCION: ['EN_PERCHA'],
    EN_PERCHA: ['EN_PERCHA', 'ALISTADO'],
    ALISTADO: ['EN_PERCHA', 'DESPACHADO'],
    DESPACHADO: [],
};

export function canTransition(from: PairState, to: PairState) {
    return PAIR_TRANSITIONS[from].includes(to);
}

/** Solo un par en percha puede venderse: el de recepción todavía no tiene ubicación y el alistado ya tiene dueño. */
export function isSellableState(state: PairState) {
    return state === 'EN_PERCHA';
}

/** Los pares que siguen dentro del almacén son los que respaldan el stock físico de Vendure. */
export function countsInStock(state: PairState) {
    return state !== 'DESPACHADO';
}

export const PAIR_STATE_LABEL: Record<PairState, string> = {
    EN_RECEPCION: 'en recepción',
    EN_PERCHA: 'en percha',
    ALISTADO: 'alistado para un pedido',
    DESPACHADO: 'despachado',
};

/** Qué hacer con un par que no está en percha cuando se intenta alistar o trasladar. */
export function pairStateAdvice(state: PairState) {
    switch (state) {
        case 'EN_RECEPCION': return 'Está en recepción: ubícalo primero en una percha escaneando su QR y el código de la percha.';
        case 'ALISTADO': return 'Ya está alistado para un pedido.';
        case 'DESPACHADO': return 'Ya fue despachado.';
        default: return '';
    }
}

/** Código escaneable de una percha: `SBS1:` más un UUID v4. */
export const SHELF_CODE_PATTERN = /^SBS1:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

/** Lo leído en una percha: el QR `SBS1:` o, como alternativa tecleada, el código visible (`P-A01`). */
export function parseShelfScan(value: string): { scanCode: string } | { code: string } {
    const raw = value.trim();
    if (/^sbs1:/i.test(raw)) {
        return { scanCode: `SBS1:${raw.slice(5).toLowerCase()}` };
    }
    return { code: raw.toUpperCase() };
}
