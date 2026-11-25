/**
 * Medios de pago del checkout (ECOMM-123): transferencia bancaria, billetera digital o PayPal del taller.
 * Un medio se puede elegir si todos los talleres del carrito lo ofrecen; con un solo taller no se habla de «cada taller».
 */

/** @typedef {'transfer' | 'wallet' | 'paypal'} WorkshopPaymentKind */
/** @typedef {{code: string, name: string, acceptsTransfer?: boolean, acceptsWallet?: boolean, acceptsPayPal?: boolean}} CartWorkshop */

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
