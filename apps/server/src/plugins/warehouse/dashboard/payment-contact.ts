import { whatsappNumber } from '../../shared/ecuador-mobile';

type ContactOrder = {
    code: string; state: string; total: number; currency: string; customer: string; email: string; phone?: string; workshop?: string;
    operation: { status?: string; amount?: number; reason?: string };
};

const money = (value: number, currency: string) => new Intl.NumberFormat('es-EC', { style: 'currency', currency }).format(value / 100);

/** Qué pasa con el pago, en una frase para el comprador. */
function paymentIssue({ state, total, currency, operation }: ContactOrder): string {
    const waiting = state === 'ArrangingPayment';
    if (operation.status === 'REJECTED') {
        return `rechazamos tu comprobante${operation.reason ? `: ${operation.reason.replace(/[.\s]+$/, '')}` : ''}.${waiting ? ' Puedes enviar otro desde tu cuenta antes de que venza la reserva.' : ''}`;
    }
    if (waiting && operation.status === 'PENDING') {
        return operation.amount != null && operation.amount !== total
            ? `el importe de tu comprobante (${money(operation.amount, currency)}) no coincide con el del pedido (${money(total, currency)}).`
            : 'estamos revisando tu comprobante y necesitamos confirmar unos datos.';
    }
    if (waiting) return 'todavía no recibimos tu comprobante de pago.';
    return 'tenemos una consulta sobre tu pago.';
}

/**
 * ECOMM-246: enlaces para escribir al comprador por el pago de su pedido, con el mensaje ya redactado. Módulo puro.
 * `whatsapp` es null si el teléfono no es un celular de Ecuador, y `email`, si el pedido no tiene correo.
 */
export function paymentContact(order: ContactOrder): { whatsapp: string | null; email: string | null } {
    const name = order.customer.trim().split(/\s+/)[0];
    const message = `Hola${name ? ` ${name}` : ''}, te escribimos${order.workshop ? ` de ${order.workshop}` : ' del taller'} por el pago de tu pedido ${order.code} (${money(order.total, order.currency)}): ${paymentIssue(order)}`;
    const number = whatsappNumber(order.phone);
    return {
        whatsapp: number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null,
        email: order.email ? `mailto:${encodeURIComponent(order.email).replace('%40', '@')}?subject=${encodeURIComponent(`Pago de tu pedido ${order.code}`)}&body=${encodeURIComponent(message)}` : null,
    };
}
