/**
 * Medios de pago del checkout (ECOMM-123): transferencia bancaria, billetera digital o PayPal del taller.
 * Un medio se puede elegir si todos los talleres del carrito lo ofrecen; con un solo taller no se habla de «cada taller».
 */

/** @typedef {'transfer' | 'wallet' | 'paypal'} WorkshopPaymentKind */
/** @typedef {{code: string, name: string, slug?: string, channelId?: string, acceptsTransfer?: boolean, acceptsWallet?: boolean, acceptsPayPal?: boolean}} CartWorkshop */

/** @type {WorkshopPaymentKind[]} */
export const PAYMENT_KINDS = ['transfer', 'wallet', 'paypal'];

const PREFIX = 'workshop-';

/** @param {WorkshopPaymentKind} kind */
export function paymentCode(kind) {
    return `${PREFIX}${kind}`;
}

/**
 * @param {string | null | undefined} code
 * @returns {WorkshopPaymentKind | null}
 */
export function paymentKindOf(code) {
    if (!code || !code.startsWith(PREFIX)) return null;
    const kind = code.slice(PREFIX.length);
    return /** @type {WorkshopPaymentKind[]} */ (PAYMENT_KINDS).includes(/** @type {WorkshopPaymentKind} */ (kind)) ? /** @type {WorkshopPaymentKind} */ (kind) : null;
}

/**
 * Talleres distintos del carrito, en el orden en que aparecen.
 * @param {{marketplaceWorkshop?: CartWorkshop | null}[]} lines
 * @returns {CartWorkshop[]}
 */
export function cartWorkshops(lines) {
    /** @type {Map<string, CartWorkshop>} */
    const workshops = new Map();
    for (const line of lines) {
        const workshop = line.marketplaceWorkshop;
        if (workshop && !workshops.has(workshop.code)) workshops.set(workshop.code, workshop);
    }
    return [...workshops.values()];
}

/**
 * @param {CartWorkshop} workshop
 * @param {WorkshopPaymentKind} kind
 */
export function workshopAccepts(workshop, kind) {
    return kind === 'transfer' ? !!workshop.acceptsTransfer : kind === 'wallet' ? !!workshop.acceptsWallet : !!workshop.acceptsPayPal;
}

/**
 * Si el medio sirve para todo el carrito y qué talleres no lo ofrecen.
 * @param {CartWorkshop[]} workshops
 * @param {WorkshopPaymentKind} kind
 */
export function paymentAvailability(workshops, kind) {
    const missing = workshops.filter(workshop => !workshopAccepts(workshop, kind)).map(workshop => workshop.name);
    return {available: workshops.length > 0 && missing.length === 0, missing};
}

/**
 * ECOMM-156: líneas del pedido agrupadas por taller, en el orden en que aparecen. Las líneas sin taller conocido (el
 * carrito todavía no lo leyó) van en un grupo sin nombre.
 * @template T
 * @param {T[]} lines
 * @param {(line: T) => CartWorkshop | null | undefined} workshopOf
 * @returns {{workshop: CartWorkshop | null, lines: T[]}[]}
 */
export function linesByWorkshop(lines, workshopOf) {
    /** @type {Map<string, {workshop: CartWorkshop | null, lines: T[]}>} */
    const groups = new Map();
    for (const line of lines) {
        const workshop = workshopOf(line) ?? null;
        const key = workshop?.code ?? '';
        const group = groups.get(key) ?? {workshop, lines: []};
        group.lines.push(line);
        groups.set(key, group);
    }
    return [...groups.values()];
}

/**
 * ECOMM-156: medios que ofrece un taller, en el orden de la tienda.
 * @param {CartWorkshop} workshop
 * @returns {WorkshopPaymentKind[]}
 */
export function workshopKinds(workshop) {
    return PAYMENT_KINDS.filter(kind => workshopAccepts(workshop, kind));
}

/**
 * ECOMM-156: el medio elegido para cada taller, si todavía lo ofrece; si un taller ofrece uno solo, ese.
 * @param {CartWorkshop[]} workshops
 * @param {Record<string, WorkshopPaymentKind | undefined>} chosen
 * @returns {Record<string, WorkshopPaymentKind>}
 */
export function resolvedWorkshopKinds(workshops, chosen) {
    /** @type {Record<string, WorkshopPaymentKind>} */
    const result = {};
    for (const workshop of workshops) {
        const kinds = workshopKinds(workshop);
        const pick = chosen[workshop.code];
        if (pick && kinds.includes(pick)) result[workshop.code] = pick;
        else if (kinds.length === 1) result[workshop.code] = kinds[0];
    }
    return result;
}

/** @typedef {'due' | 'review' | 'paid' | 'rejected'} WorkshopPaymentStatus */

/**
 * ECOMM-161: estado del pago de un taller para su pestaña del paso «Pago»: por pagar, comprobante en revisión, pagado o
 * comprobante rechazado (hay que enviar otro).
 * @param {{paid: boolean, proofStatus: string | null}} instruction
 * @returns {WorkshopPaymentStatus}
 */
export function workshopPaymentStatus(instruction) {
    if (instruction.paid || instruction.proofStatus === 'APPROVED') return 'paid';
    if (instruction.proofStatus === 'PENDING') return 'review';
    if (instruction.proofStatus === 'REJECTED') return 'rejected';
    return 'due';
}

/**
 * ECOMM-161: pestaña que se abre primero: la del primer taller con algo por hacer (rechazado antes que por pagar); si
 * no queda nada, la del primero.
 * @param {Array<{channelCode: string, paid: boolean, proofStatus: string | null}>} items
 * @returns {string}
 */
export function initialPaymentTab(items) {
    const pick = (/** @type {WorkshopPaymentStatus} */ status) => items.find(item => workshopPaymentStatus(item) === status);
    return (pick('rejected') ?? pick('due') ?? items[0])?.channelCode ?? '';
}

/**
 * ECOMM-164: clave de un rechazo con la reserva retenida, para mostrar su modal una sola vez (un rechazo nuevo del mismo
 * taller tiene otra fecha y vuelve a avisar).
 * @param {{channelCode: string, proofReviewedAt?: string | null}} instruction
 */
export function retryNoticeKey(instruction) {
    return `${instruction.channelCode}:${instruction.proofReviewedAt ?? ''}`;
}

/**
 * ECOMM-167: acordeón que se abre después de que el comprador paga o envía el comprobante de un taller: el siguiente
 * taller con algo por hacer (por pagar o rechazado), empezando por el que sigue en la lista. Sin nada pendiente, `null`.
 * @param {Array<{channelCode: string, paid: boolean, proofStatus: string | null}>} items
 * @param {string} current
 * @returns {string | null}
 */
export function nextPaymentPanel(items, current) {
    const start = Math.max(0, items.findIndex(item => item.channelCode === current));
    const ordered = [...items.slice(start + 1), ...items.slice(0, start + 1)];
    const pending = ordered.find(item => ['due', 'rejected'].includes(workshopPaymentStatus(item)));
    return pending?.channelCode ?? null;
}
