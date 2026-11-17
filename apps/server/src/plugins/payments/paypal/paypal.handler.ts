import { LanguageCode, Logger, PaymentMethodHandler } from '@vendure/core';
import { assertReservationBeforePayment } from '../../marketplace/marketplace-strategies';
import { captureOrRetrievePayPalOrder, parseEnvironment, verifyPayPalOrder } from './paypal-client';

export const PAYPAL_HANDLER_CODE = 'paypal-payment-handler';

/**
 * Controlador de PayPal. Solo liquida tras capturar y verificar el pedido en PayPal.
 * `allowSimulation` lo decide `vendure-config.ts` (solo en desarrollo); fuera de él se ignora
 * cualquier `metadata.simulated` enviada por el cliente.
 */
export function createPayPalPaymentHandler(options: { allowSimulation: boolean; fetch?: typeof fetch }) {
    return new PaymentMethodHandler({
        code: PAYPAL_HANDLER_CODE,
        description: [
            { languageCode: LanguageCode.es, value: 'Pasarela de pagos PayPal (tarjetas internacionales y saldo PayPal)' },
            { languageCode: LanguageCode.en, value: 'PayPal payment gateway (international cards and PayPal balance)' },
        ],
        args: {
            clientId: { type: 'string', label: [{ languageCode: LanguageCode.es, value: 'PayPal Client ID' }, { languageCode: LanguageCode.en, value: 'PayPal Client ID' }] },
            clientSecret: { type: 'string', label: [{ languageCode: LanguageCode.es, value: 'PayPal Client Secret' }, { languageCode: LanguageCode.en, value: 'PayPal Client Secret' }] },
            environment: { type: 'string', defaultValue: 'sandbox', label: [{ languageCode: LanguageCode.es, value: 'Entorno (sandbox o live)' }, { languageCode: LanguageCode.en, value: 'Environment (sandbox or live)' }] },
        },
        createPayment: async (ctx, order, amount, args, metadata) => {
            await assertReservationBeforePayment(ctx, order);
            const paypalOrderId = typeof metadata.paypalOrderId === 'string' ? metadata.paypalOrderId : '';
            if (options.allowSimulation && metadata.simulated === true && !paypalOrderId) {
                return { amount, state: 'Settled', transactionId: `PAYPAL-DEV-${order.code}`, metadata: { mode: 'dev_simulation' } };
            }
            const clientId = args.clientId?.trim();
            const clientSecret = args.clientSecret?.trim();
            if (!clientId || !clientSecret) return { amount, state: 'Declined', errorMessage: 'PayPal no está configurado.', metadata: {} };
            if (!paypalOrderId) return { amount, state: 'Declined', errorMessage: 'Falta el pedido de PayPal aprobado por el comprador.', metadata: {} };
            try {
                const paypalOrder = await captureOrRetrievePayPalOrder({ clientId, clientSecret, environment: parseEnvironment(args.environment) }, paypalOrderId, options.fetch);
                const verification = verifyPayPalOrder(paypalOrder, { amount, currencyCode: order.currencyCode, orderCode: order.code });
                if (!verification.ok) return { amount, state: 'Declined', errorMessage: verification.reason, metadata: { paypalOrderId } };
                return { amount, state: 'Settled', transactionId: verification.captureId, metadata: { paypalOrderId, status: verification.status } };
            } catch (error) {
                Logger.warn(`PayPal ${paypalOrderId}: ${error instanceof Error ? error.message : String(error)}`, 'PayPalPaymentHandler');
                return { amount, state: 'Declined', errorMessage: 'No se pudo confirmar el pago con PayPal.', metadata: { paypalOrderId } };
            }
        },
        settlePayment: async () => ({ success: true }),
    });
}
