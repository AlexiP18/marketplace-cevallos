import {uniqueByOrderCode} from './shipment-rules.mjs';

/** ECOMM-189: pedidos de taller cuyo pago aprobado ya se avisó en este navegador. */
export const APPROVED_ANNOUNCED_KEY = 'calzarte:payment-approved-announced';
/** ECOMM-189: pedidos del comprador cuyo «Todos los pagos fueron confirmados» ya se avisó en este navegador. */
export const CONFIRMED_ANNOUNCED_KEY = 'calzarte:payments-confirmed-announced';

const BEFORE_DISPATCH = ['PAYMENT_APPROVED', 'PICKING'];

/**
 * Pedidos de taller con el comprobante recién aprobado: con fecha de aprobación, todavía sin despachar (el despacho
 * tiene su propio aviso) y sin aviso previo. PayPal no tiene fecha de aprobación y no se avisa.
 * @template {{orderCode: string, stage: string, approvedAt?: string | null}} T
 * @param {T[]} entries
 * @param {string[]} announced
 * @returns {T[]}
 */
export function approvalsToAnnounce(entries, announced) {
    const seen = new Set(announced);
    return uniqueByOrderCode(entries).filter(entry => Boolean(entry.approvedAt) && BEFORE_DISPATCH.includes(entry.stage) && !seen.has(entry.orderCode));
}

/**
 * Todos los talleres vigentes del pedido tienen el pago confirmado y ninguno despachó todavía. El avance general es el
 * del taller más atrasado sin contar los cancelados, así que basta con mirarlo.
 * @param {{stage: string, workshops: unknown[]} | null | undefined} progress
 * @returns {boolean}
 */
export function paymentsConfirmed(progress) {
    return Boolean(progress && progress.workshops.length > 0 && BEFORE_DISPATCH.includes(progress.stage));
}
