/** ECOMM-216: motivos de un traslado entre perchas. Puro: lo usan el servidor, que valida, y la pantalla, que los lista. */
export const MOVE_REASONS = ['REORGANIZACION', 'FALTA_ESPACIO', 'MAL_UBICADO', 'CERCA_DESPACHO', 'PERCHA_FUERA_DE_USO', 'OTRO'] as const;
export type MoveReason = (typeof MOVE_REASONS)[number];

export const MOVE_REASON_LABEL: Record<MoveReason, string> = {
    REORGANIZACION: 'Reorganización de la bodega',
    FALTA_ESPACIO: 'Falta de espacio en la percha',
    MAL_UBICADO: 'Estaba en la percha equivocada',
    CERCA_DESPACHO: 'Acercar al área de despacho',
    PERCHA_FUERA_DE_USO: 'Percha en arreglo o fuera de uso',
    OTRO: 'Otro motivo',
};

/** Cajas por traslado: alcanza para un nivel lleno y mantiene corta la transacción. */
export const MAX_MOVE_BOXES = 200;
export const MIN_OTHER_REASON = 4;
export const MAX_OTHER_REASON = 200;

/** Texto del motivo para el kardex y el historial de las cajas. Con «Otro» es lo que escribió la persona. */
export function moveReasonText(code: unknown, other: unknown) {
    if (!(MOVE_REASONS as readonly unknown[]).includes(code)) throw new Error('Elige el motivo del traslado.');
    if (code !== 'OTRO') return MOVE_REASON_LABEL[code as MoveReason];
    const text = typeof other === 'string' ? other.trim() : '';
    if (text.length < MIN_OTHER_REASON || text.length > MAX_OTHER_REASON) throw new Error(`Escribe el motivo del traslado, de ${MIN_OTHER_REASON} a ${MAX_OTHER_REASON} caracteres.`);
    return text;
}
