/**
 * ECOMM-202: códigos de motivo de un ajuste de stock por cantidad. La migración `1791780700000` los restringe con un
 * CHECK; el dashboard muestra la etiqueta. «Otro» exige una nota más larga para explicarlo.
 */
export const ADJUSTMENT_REASONS = ['DIFERENCIA_CONTEO', 'DETERIORO', 'ERROR_REGISTRO', 'MUESTRA', 'OTRO'] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];

export const ADJUSTMENT_REASON_LABEL: Record<AdjustmentReason, string> = {
    DIFERENCIA_CONTEO: 'Diferencia de conteo',
    DETERIORO: 'Deterioro o merma',
    ERROR_REGISTRO: 'Corrección de un registro',
    MUESTRA: 'Muestra o exhibición',
    OTRO: 'Otro motivo',
};

export function isAdjustmentReason(value: unknown): value is AdjustmentReason {
    return typeof value === 'string' && (ADJUSTMENT_REASONS as readonly string[]).includes(value);
}

/** Largo mínimo de la nota: «Otro» necesita explicarse; los demás códigos ya dicen el porqué. */
export function minimumAdjustmentNote(code: AdjustmentReason) {
    return code === 'OTRO' ? 15 : 8;
}

/**
 * ECOMM-205: códigos de motivo de la baja de un par (solo el Administrador). Van al kardex como `reasonCode`; la
 * migración `1791780900000` amplía el CHECK con ROBO y PERDIDA.
 */
export const WRITE_OFF_REASONS = ['ROBO', 'DETERIORO', 'PERDIDA', 'OTRO'] as const;
export type WriteOffReason = (typeof WRITE_OFF_REASONS)[number];

export const WRITE_OFF_REASON_LABEL: Record<WriteOffReason, string> = {
    ROBO: 'Robo',
    DETERIORO: 'Daño o deterioro',
    PERDIDA: 'Pérdida',
    OTRO: 'Otro motivo',
};

export function isWriteOffReason(value: unknown): value is WriteOffReason {
    return typeof value === 'string' && (WRITE_OFF_REASONS as readonly string[]).includes(value);
}

/** Todo código que puede guardar el kardex: los de ajuste y los de baja. */
export type KardexReason = AdjustmentReason | WriteOffReason;

/** Etiqueta de cualquier código del kardex, o vacía si no se conoce. */
export function kardexReasonLabel(value: unknown) {
    if (isAdjustmentReason(value)) return ADJUSTMENT_REASON_LABEL[value];
    if (isWriteOffReason(value)) return WRITE_OFF_REASON_LABEL[value];
    return '';
}
