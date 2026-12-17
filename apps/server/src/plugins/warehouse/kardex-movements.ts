/**
 * ECOMM-226: tipos de movimiento del kardex, el área a la que pertenece cada uno y de dónde a dónde va. Puro: lo usan el
 * servicio (para filtrar por área en SQL) y el dashboard (pestañas, guía de tipos y columnas de origen y destino).
 *
 * La clave de un movimiento es la operación anotada por Bodega (`warehouse_movement_note.operation`) o, sin nota, el
 * tipo de Vendure (`stock_movement.type`).
 */
export type KardexArea = 'ENTRADA' | 'SALIDA' | 'AJUSTE' | 'INTERNO';

export type KardexKind = { key: string; label: string; area: KardexArea; description: string };

export const KARDEX_AREAS: Array<{ area: KardexArea; label: string; description: string }> = [
    { area: 'ENTRADA', label: 'Entradas', description: 'Pares que llegan al almacén: del taller, de una devolución o de una venta cancelada.' },
    { area: 'SALIDA', label: 'Salidas', description: 'Pares que salen del almacén: vendidos o enviados en un cambio.' },
    { area: 'AJUSTE', label: 'Ajustes', description: 'Correcciones del físico: bajas, pares perdidos, anulados o encontrados, y cambios hechos fuera de Bodega.' },
    { area: 'INTERNO', label: 'Internos', description: 'Traslados entre perchas y reservas de pedidos. No cambian el total del almacén; se ven en «General».' },
];

export const KARDEX_KINDS: KardexKind[] = [
    { key: 'RECEPCION', label: 'Ingreso del taller', area: 'ENTRADA', description: 'Pares nuevos que entran a recepción con su QR, por una orden de ingreso.' },
    { key: 'DEVOLUCION', label: 'Devolución', area: 'ENTRADA', description: 'Pares de un pedido que vuelven al almacén.' },
    { key: 'CANCELLATION', label: 'Venta cancelada', area: 'ENTRADA', description: 'Pares de una venta despachada que se canceló y vuelven al físico.' },
    { key: 'SALE', label: 'Venta', area: 'SALIDA', description: 'Pares que salen con un pedido despachado.' },
    { key: 'CAMBIO_SALIDA', label: 'Cambio (sale)', area: 'SALIDA', description: 'Par que sale hacia el cliente para reemplazar uno devuelto.' },
    { key: 'AJUSTE', label: 'Baja sin QR', area: 'AJUSTE', description: 'Pares sin QR dados de baja por el administrador, con su motivo.' },
    { key: 'PAR_ANULADO', label: 'Par anulado', area: 'AJUSTE', description: 'Par dado de baja por daño, falla o error de ingreso.' },
    { key: 'PAR_PERDIDO', label: 'Par perdido', area: 'AJUSTE', description: 'Par que no aparece en el conteo.' },
    { key: 'PAR_ENCONTRADO', label: 'Par encontrado', area: 'AJUSTE', description: 'Par perdido que vuelve a aparecer.' },
    { key: 'ADJUSTMENT', label: 'Ajuste fuera de Bodega', area: 'AJUSTE', description: 'Cambio de existencias hecho desde el catálogo o una importación, sin pasar por Bodega.' },
    { key: 'TRASLADO_SALIDA', label: 'Traslado (sale)', area: 'INTERNO', description: 'Pares que salen de una percha o de recepción hacia otra ubicación.' },
    { key: 'TRASLADO_ENTRADA', label: 'Traslado (entra)', area: 'INTERNO', description: 'Pares que llegan a una percha desde otra ubicación.' },
    { key: 'RESERVA_TEMPORAL', label: 'Reserva del checkout', area: 'INTERNO', description: 'Pares apartados mientras el comprador paga.' },
    { key: 'ALLOCATION', label: 'Reserva de pedido', area: 'INTERNO', description: 'Pares apartados para un pedido.' },
    { key: 'RELEASE', label: 'Reserva liberada', area: 'INTERNO', description: 'Pares apartados que vuelven a estar disponibles.' },
];

const BY_KEY = new Map(KARDEX_KINDS.map(kind => [kind.key, kind]));

/** Tipo de un movimiento; una clave nueva sin catalogar se muestra tal cual, como ajuste. */
export const kardexKind = (key: string): KardexKind => BY_KEY.get(key) ?? { key, label: key, area: 'AJUSTE', description: 'Movimiento sin catalogar.' };

export const isKardexArea = (value: unknown): value is KardexArea => KARDEX_AREAS.some(item => item.area === value);

/** Expresión SQL con el área de cada movimiento; `key` es la expresión de su clave. Solo usa las claves fijas de arriba. */
export const kardexAreaSql = (key: string) =>
    `CASE ${key} ${KARDEX_KINDS.map(kind => `WHEN '${kind.key}' THEN '${kind.area}'`).join(' ')} ELSE 'AJUSTE' END`;

/** Nombre legible de una ubicación sin percha; las perchas conservan su código. */
export const placeName = (code: string) => ({ RECEPCION: 'Recepción', CUARENTENA: 'Cuarentena' } as Record<string, string>)[code] ?? code;

export type KardexRouteInput = {
    kind: string; quantity: number; locationCode: string;
    /** La otra ubicación de un traslado. */ counterpartCode?: string | null;
    /** Pedido de la línea. */ orderCode?: string | null;
    /** Orden de ingreso de una recepción. */ receiptName?: string | null;
};

/** ECOMM-226: de dónde sale y a dónde llega cada movimiento. Sin dato de la otra parte, «—». */
export function kardexRoute(row: KardexRouteInput): { origin: string; destination: string } {
    const here = row.locationCode;
    const order = row.orderCode ? `Pedido ${row.orderCode}` : 'Pedido';
    switch (row.kind) {
        case 'RECEPCION': return { origin: row.receiptName ? `Taller · ${row.receiptName}` : 'Taller', destination: here };
        case 'TRASLADO_SALIDA': return { origin: here, destination: row.counterpartCode || '—' };
        case 'TRASLADO_ENTRADA': return { origin: row.counterpartCode || '—', destination: here };
        case 'RESERVA_TEMPORAL':
        case 'ALLOCATION': return { origin: here, destination: `${order} (reservado)` };
        case 'RELEASE': return { origin: `${order} (reservado)`, destination: here };
        case 'SALE': return { origin: here, destination: row.orderCode ? `Cliente · pedido ${row.orderCode}` : 'Cliente' };
        case 'CANCELLATION': return { origin: `${order} (cancelado)`, destination: here };
        case 'DEVOLUCION': return { origin: 'Cliente (devolución)', destination: here };
        case 'CAMBIO_SALIDA': return { origin: here, destination: 'Cliente (cambio)' };
        case 'PAR_ENCONTRADO': return { origin: 'Faltante', destination: here };
        case 'PAR_PERDIDO': return { origin: here, destination: 'Perdido' };
        case 'PAR_ANULADO': return { origin: here, destination: 'Baja' };
        default: return row.quantity < 0 ? { origin: here, destination: 'Baja' } : { origin: 'Ajuste', destination: here };
    }
}
