/**
 * Adaptador HTTP de la API REST de PayPal (Orders v2). No depende de Vendure: recibe credenciales
 * y devuelve datos, para poder probar la verificación sin red.
 */
export type PayPalEnvironment = 'sandbox' | 'live';
export interface PayPalCredentials { clientId: string; clientSecret: string; environment: PayPalEnvironment }
export interface PayPalExpectation { amount: number; currencyCode: string; orderCode: string }
export type PayPalVerification =
    | { ok: true; captureId: string; status: string }
    | { ok: false; reason: string };

const ZERO_DECIMAL = new Set(['HUF', 'JPY', 'TWD']);
/**
 * Límite de cada llamada a PayPal. Crear y capturar pedidos ocurre dentro de una transacción con bloqueos sobre el
 * pedido del taller: una respuesta colgada no debe retenerlos (aprobaciones de Bodega y vencimiento de reservas).
 */
export const PAYPAL_TIMEOUT_MS = 15_000;
export const PAYPAL_ORDER_ID = /^[A-Z0-9]{8,40}$/;

export function paypalBaseUrl(environment: PayPalEnvironment) {
    return environment === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

/** Convierte unidades menores de Vendure al formato decimal que exige PayPal. */
export function toPayPalAmount(minorUnits: number, currencyCode: string) {
    if (!Number.isSafeInteger(minorUnits) || minorUnits <= 0) throw new Error('Importe inválido para PayPal.');
    return ZERO_DECIMAL.has(currencyCode) ? String(minorUnits) : (minorUnits / 100).toFixed(2);
}

export function parseEnvironment(value: unknown): PayPalEnvironment {
    return value === 'live' ? 'live' : 'sandbox';
}

/**
 * Comprueba que la respuesta de PayPal corresponde exactamente al pedido de Vendure:
 * estado COMPLETED, captura completada, moneda, importe y referencia del pedido.
 */
export function verifyPayPalOrder(order: any, expected: PayPalExpectation): PayPalVerification {
    if (!order || order.status !== 'COMPLETED') return { ok: false, reason: `PayPal no completó el pedido (${order?.status ?? 'sin estado'}).` };
    const units = Array.isArray(order.purchase_units) ? order.purchase_units : [];
    if (units.length !== 1) return { ok: false, reason: 'El pedido de PayPal debe tener una sola unidad de compra.' };
    const unit = units[0];
    const captures = (unit.payments?.captures ?? []).filter((capture: any) => capture.status === 'COMPLETED');
    if (captures.length !== 1) return { ok: false, reason: 'PayPal no registra una captura completada.' };
    const capture = captures[0];
    // La consulta del pedido trae `custom_id` en la unidad de compra; la respuesta de la captura lo trae en la captura.
    // Se acepta cualquiera de los dos, pero ninguno puede contradecir al pedido de Vendure.
    const references = [unit.custom_id, capture.custom_id].filter(value => value !== undefined && value !== null);
    if (!references.length || references.some(value => value !== expected.orderCode)) return { ok: false, reason: 'El pedido de PayPal no corresponde a este pedido.' };
    const value = toPayPalAmount(expected.amount, expected.currencyCode);
    if (capture.amount?.currency_code !== expected.currencyCode) return { ok: false, reason: 'La moneda cobrada por PayPal no coincide con el pedido.' };
    if (capture.amount?.value !== value) return { ok: false, reason: 'El importe cobrado por PayPal no coincide con el pedido.' };
    return { ok: true, captureId: String(capture.id), status: order.status };
}

export async function accessToken(credentials: PayPalCredentials, fetchImpl: typeof fetch) {
    const response = await fetchImpl(`${paypalBaseUrl(credentials.environment)}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
            Authorization: `Basic ${Buffer.from(`${credentials.clientId}:${credentials.clientSecret}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
        signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error('No se pudo autenticar con PayPal.');
    const data = await response.json() as { access_token?: string };
    if (!data.access_token) throw new Error('PayPal no devolvió un token de acceso.');
    return data.access_token;
}

async function call(credentials: PayPalCredentials, path: string, init: RequestInit, fetchImpl: typeof fetch) {
    const token = await accessToken(credentials, fetchImpl);
    const response = await fetchImpl(`${paypalBaseUrl(credentials.environment)}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers as Record<string, string> | undefined) },
        signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
    });
    const body = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, body: body as any };
}

export async function createPayPalOrder(credentials: PayPalCredentials, expected: PayPalExpectation, fetchImpl: typeof fetch = fetch) {
    const result = await call(credentials, '/v2/checkout/orders', {
        method: 'POST',
        // Misma clave para el mismo pedido de Vendure: un reintento no crea un segundo pedido de PayPal.
        headers: { 'PayPal-Request-Id': `vendure-${expected.orderCode}-${expected.amount}` },
        body: JSON.stringify({
            intent: 'CAPTURE',
            purchase_units: [{
                custom_id: expected.orderCode,
                invoice_id: expected.orderCode,
                amount: { currency_code: expected.currencyCode, value: toPayPalAmount(expected.amount, expected.currencyCode) },
            }],
        }),
    }, fetchImpl);
    if (!result.ok || typeof result.body?.id !== 'string') throw new Error('PayPal no pudo crear el pedido.');
    return result.body.id as string;
}

/** Captura el pedido; si ya estaba capturado lo consulta para verificarlo igualmente. */
export async function captureOrRetrievePayPalOrder(credentials: PayPalCredentials, paypalOrderId: string, fetchImpl: typeof fetch = fetch) {
    if (!PAYPAL_ORDER_ID.test(paypalOrderId)) throw new Error('Identificador de pedido de PayPal inválido.');
    // `return=representation` devuelve el pedido completo (con `custom_id` en la unidad), no la respuesta mínima.
    const capture = await call(credentials, `/v2/checkout/orders/${paypalOrderId}/capture`, { method: 'POST', headers: { Prefer: 'return=representation' } }, fetchImpl);
    if (capture.ok) return capture.body;
    if (capture.body?.details?.[0]?.issue === 'ORDER_ALREADY_CAPTURED') {
        const order = await call(credentials, `/v2/checkout/orders/${paypalOrderId}`, { method: 'GET' }, fetchImpl);
        if (order.ok) return order.body;
    }
    return capture.body;
}

/** Comprueba que el Client ID y el secreto son válidos en el entorno indicado (obtiene un token). */
export async function verifyPayPalCredentials(credentials: PayPalCredentials, fetchImpl: typeof fetch = fetch) {
    await accessToken(credentials, fetchImpl);
    return true;
}
