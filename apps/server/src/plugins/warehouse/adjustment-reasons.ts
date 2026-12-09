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
