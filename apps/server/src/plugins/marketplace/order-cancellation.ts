/**
 * Motivos con los que el marketplace cancela pedidos por taller. Quedan en el historial del pedido y los usa el aviso
 * de cancelación al cliente (ECOMM-87), así que forman parte del contrato del dominio.
 */
export const RESERVATION_EXPIRED_REASON = 'Reserva expirada automáticamente al cumplirse su plazo';
export const AGGREGATE_CANCELLED_REASON = 'Cancelación de la orden principal';
