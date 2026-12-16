/**
 * ECOMM-230: reglas del panel de notificaciones del encabezado, sin dependencias del navegador ni del servidor para
 * probarlas en `test/notification-center-ecomm230.test.cjs`.
 */
export type PanelNotification = {
    id: string; createdAt: string; kind: string; title: string; body: string;
    communityShipmentId: string | null; orderId: string | null; readAt: string | null;
};

export const NOTIFICATION_GROUPS: ReadonlyArray<{ id: string; title: string; kinds: readonly string[] }> = [
    { id: 'orders', title: 'Compras nuevas', kinds: ['NEW_ORDER'] },
    { id: 'proofs', title: 'Comprobantes', kinds: ['PAYMENT_PROOF'] },
    { id: 'payments', title: 'Pagos confirmados', kinds: ['PAYMENT_CONFIRMED'] },
    { id: 'community', title: 'Envíos comunitarios', kinds: ['COMMUNITY_SHIPMENT', 'COMMUNITY_STATUS', 'COMMUNITY_MESSAGE'] },
];
const OTHER = { id: 'other', title: 'Otros avisos' };
const KIND_WORDS: Record<string, string> = {
    NEW_ORDER: 'compra pedido nuevo', PAYMENT_PROOF: 'comprobante pago transferencia', PAYMENT_CONFIRMED: 'pago confirmado',
    COMMUNITY_SHIPMENT: 'envío comunitario', COMMUNITY_STATUS: 'envío comunitario estado', COMMUNITY_MESSAGE: 'envío comunitario mensaje',
};

/** Coincide con el título, el texto o las palabras del tipo; varias palabras deben aparecer todas. */
export function filterNotifications(items: readonly PanelNotification[], query: string, unreadOnly: boolean): PanelNotification[] {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter(item => {
        if (unreadOnly && item.readAt) return false;
        if (!words.length) return true;
        const haystack = `${item.title} ${item.body} ${KIND_WORDS[item.kind] ?? ''}`.toLowerCase();
        return words.every(word => haystack.includes(word));
    });
}

/** Agrupa por tipo en el orden de `NOTIFICATION_GROUPS`, sin grupos vacíos; dentro de cada uno, lo más reciente primero. */
export function groupNotifications(items: readonly PanelNotification[]) {
    const known = new Set(NOTIFICATION_GROUPS.flatMap(group => group.kinds));
    const newest = (list: PanelNotification[]) => list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return [
        ...NOTIFICATION_GROUPS.map(group => ({ id: group.id, title: group.title, items: newest(items.filter(item => group.kinds.includes(item.kind))) })),
        { ...OTHER, items: newest(items.filter(item => !known.has(item.kind))) },
    ].filter(group => group.items.length > 0);
}

/** «hace 5 min», «hace 3 h», «ayer»; desde una semana, la fecha. */
export function relativeTime(value: string, now = Date.now()): string {
    const seconds = Math.round((now - new Date(value).getTime()) / 1000);
    const format = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
    if (seconds < 60) return 'hace un momento';
    if (seconds < 3600) return format.format(-Math.floor(seconds / 60), 'minute');
    if (seconds < 86_400) return format.format(-Math.floor(seconds / 3600), 'hour');
    if (seconds < 7 * 86_400) return format.format(-Math.floor(seconds / 86_400), 'day');
    return new Date(value).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' });
}
