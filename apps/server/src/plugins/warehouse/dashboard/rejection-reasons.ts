/**
 * ECOMM-246: motivos para rechazar un comprobante. Módulo puro. El comprador recibe el texto por correo y en la tienda,
 * así que cada uno le dice qué pasó. Con «Otro», el taller lo escribe.
 */
export const REJECTION_REASONS = [
    'El importe del comprobante no coincide con el del pedido',
    'No encontramos la transferencia en la cuenta del taller',
    'El comprobante no se lee bien o está incompleto',
    'La referencia no coincide con la del comprobante',
    'El pago se hizo a otra cuenta',
    'El comprobante ya se usó en otro pedido',
    'El comprobante parece falso o adulterado',
] as const;
export const OTHER_REASON = 'OTRO';
/** Los mismos límites que exige el servidor (`reviewPayment`). */
export const REASON_LIMITS = { min: 5, max: 500 } as const;

/** Motivo que se envía, o '' mientras falte elegirlo o escribirlo. */
export function rejectionReason(choice: string, other: string): string {
    if (choice !== OTHER_REASON) return (REJECTION_REASONS as readonly string[]).includes(choice) ? choice : '';
    const text = other.trim();
    return text.length >= REASON_LIMITS.min && text.length <= REASON_LIMITS.max ? text : '';
}
