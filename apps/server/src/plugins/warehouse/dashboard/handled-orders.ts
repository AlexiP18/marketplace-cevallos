/**
 * ECOMM-148: pedidos que el usuario acaba de resolver en esta pestaña (p. ej. aprobó el pago). El aviso en vivo no repite
 * «Pago confirmado» de esos pedidos: ya lo dijo el mensaje de la acción. Vive en memoria de la pestaña.
 */
const handled = new Map<string, number>();
const TTL_MS = 10 * 60_000;

export function markHandled(orderId: string | number) {
    handled.set(String(orderId), Date.now());
}

export function wasHandled(orderId: string | number | null | undefined) {
    if (orderId == null) return false;
    const at = handled.get(String(orderId));
    if (at == null) return false;
    if (Date.now() - at > TTL_MS) { handled.delete(String(orderId)); return false; }
    return true;
}
