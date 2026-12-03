import { Inject, Injectable } from '@nestjs/common';
import { ForbiddenError, ID, isGraphQlErrorResult, Logger, Order, OrderService, Permission, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { SellerProfile } from '../multivendor/entities/seller-profile.entity';
import {
    captureOrRetrievePayPalOrder, createPayPalOrder, parseEnvironment, PayPalCredentials,
    verifyPayPalCredentials, verifyPayPalOrder,
} from '../payments';
import { MARKETPLACE_OPTIONS, MarketplaceOptions } from './marketplace.options';
import { SellerPayPalAccount } from './seller-paypal-account.entity';

export const SELLER_PAYPAL_METHOD = 'paypal-taller';
const CLIENT_ID = /^[A-Za-z0-9_-]{20,200}$/;
const SECRET = /^[A-Za-z0-9_-]{20,200}$/;

/**
 * PayPal propio de cada taller: el administrador del taller registra y verifica sus credenciales,
 * y el comprador paga la parte de ese taller directamente a su cuenta. El servidor crea el pedido
 * de PayPal por el importe del pedido del taller, lo captura, lo verifica y registra el pago.
 */
@Injectable()
export class SellerPayPalService {
    constructor(
        private connection: TransactionalConnection,
        private orders: OrderService,
        @Inject(MARKETPLACE_OPTIONS) private options: MarketplaceOptions,
    ) {}

    private get cipher() {
        if (!this.options.paymentCredentials) throw new UserInputError('El servidor no tiene configurada la clave de credenciales de pago (PAYMENT_CREDENTIALS_KEY).');
        return this.options.paymentCredentials;
    }

    private get fetchImpl() { return this.options.fetch ?? fetch; }

    // ---------- Configuración del taller (dashboard) ----------

    private async ownChannel(ctx: RequestContext) {
        if (!ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        const profile = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } } });
        if (!profile) throw new UserInputError('Selecciona el canal de un taller para configurar su PayPal.');
        return Number(ctx.channelId);
    }

    async status(ctx: RequestContext) {
        const channelId = await this.ownChannel(ctx);
        const account = await this.connection.getRepository(ctx, SellerPayPalAccount).findOneBy({ channelId });
        return {
            available: Boolean(this.options.paymentCredentials),
            configured: Boolean(account),
            clientId: account?.clientId ?? null,
            environment: account?.environment ?? null,
            verifiedAt: account?.verifiedAt ?? null,
        };
    }

    /** Verifica las credenciales contra PayPal antes de guardarlas; el secreto se cifra. */
    async save(ctx: RequestContext, input: { clientId: string; clientSecret: string; environment: string }) {
        const channelId = await this.ownChannel(ctx);
        const clientId = input.clientId.trim();
        const clientSecret = input.clientSecret.trim();
        const environment = parseEnvironment(input.environment);
        if (input.environment !== environment) throw new UserInputError('El entorno debe ser sandbox (pruebas) o live (cobros reales).');
        if (!CLIENT_ID.test(clientId)) throw new UserInputError('El Client ID no tiene el formato de PayPal.');
        if (!SECRET.test(clientSecret)) throw new UserInputError('El Secret no tiene el formato de PayPal.');
        const cipher = this.cipher;
        try {
            await verifyPayPalCredentials({ clientId, clientSecret, environment }, this.fetchImpl);
        } catch {
            throw new UserInputError(`PayPal rechazó estas credenciales en el entorno ${environment === 'live' ? 'live (cobros reales)' : 'sandbox (pruebas)'}. Revisa que copiaste el Client ID y el Secret de la misma aplicación y del mismo entorno.`);
        }
        const repo = this.connection.getRepository(ctx, SellerPayPalAccount);
        const account = (await repo.findOneBy({ channelId })) ?? new SellerPayPalAccount({ channelId });
        account.clientId = clientId;
        account.environment = environment;
        account.secretCiphertext = cipher.encrypt(clientSecret);
        account.verifiedAt = new Date();
        await repo.save(account);
        return this.status(ctx);
    }

    async remove(ctx: RequestContext) {
        const channelId = await this.ownChannel(ctx);
        await this.connection.getRepository(ctx, SellerPayPalAccount).delete({ channelId });
        return this.status(ctx);
    }

    // ---------- Checkout (tienda) ----------

    /** Datos públicos para el botón de PayPal del taller; null si no tiene PayPal o falta la clave del servidor. */
    async publicConfig(ctx: RequestContext, channelId: number) {
        if (!this.options.paymentCredentials) return null;
        const account = await this.connection.getRepository(ctx, SellerPayPalAccount).findOneBy({ channelId });
        return account ? { clientId: account.clientId, environment: account.environment } : null;
    }

    private async credentials(ctx: RequestContext, channelId: number): Promise<PayPalCredentials> {
        const account = await this.connection.getRepository(ctx, SellerPayPalAccount).createQueryBuilder('account')
            .addSelect('account.secretCiphertext').where('account.channelId = :channelId', { channelId }).getOne();
        if (!account) throw new UserInputError('Este taller no tiene PayPal configurado.');
        return { clientId: account.clientId, clientSecret: this.cipher.decrypt(account.secretCiphertext), environment: account.environment };
    }

    /** Pedido del taller dentro del pedido activo del comprador, bloqueado y sin pagos previos. */
    private async sellerOrder(tx: RequestContext, ctx: RequestContext, channelCode: string, orderId?: ID) {
        const id = orderId ?? ctx.session?.activeOrderId;
        if (!id) throw new ForbiddenError();
        const parent = await this.connection.getRepository(tx, Order).findOne({ where: { id }, relations: ['customer.user'] });
        if (!parent || parent.state !== 'ArrangingPayment' || (parent.customer?.user && String(parent.customer.user.id) !== String(ctx.activeUserId))) throw new ForbiddenError();
        const profile = await this.connection.getRepository(tx, SellerProfile).findOne({ where: { channel: { code: channelCode } }, relations: ['channel'] });
        if (!profile || profile.status !== 'ACTIVE') throw new UserInputError('El taller indicado no está disponible.');
        const [row] = await this.connection.getRepository(tx, Order).query(
            `SELECT o.id FROM "order" o WHERE o."aggregateOrderId"=$1 AND EXISTS(SELECT 1 FROM order_line l WHERE l."orderId"=o.id AND l."sellerChannelId"=$2)`,
            [parent.id, profile.channel.id]);
        if (!row) throw new UserInputError('El taller indicado no forma parte de este pedido.');
        await this.connection.getRepository(tx, Order).query('SELECT pg_advisory_xact_lock($1,$2)', [17917761, row.id]);
        await this.connection.getRepository(tx, Order).query('SELECT id FROM "order" WHERE id=$1 FOR UPDATE', [row.id]);
        const child = await this.connection.getRepository(tx, Order).findOneOrFail({ where: { id: row.id }, relations: ['payments'] });
        return { child, channelId: Number(profile.channel.id) };
    }

    async createOrder(ctx: RequestContext, channelCode: string, orderId?: ID) {
        return this.connection.withTransaction(ctx, async tx => {
            const { child, channelId } = await this.sellerOrder(tx, ctx, channelCode, orderId);
            if (child.state !== 'ArrangingPayment' || child.payments.some(p => ['Settled', 'Authorized'].includes(p.state))) throw new UserInputError('La parte de este taller ya está pagada o no admite pagos.');
            const credentials = await this.credentials(tx, channelId);
            return createPayPalOrder(credentials, { amount: child.totalWithTax, currencyCode: child.currencyCode, orderCode: child.code }, this.fetchImpl);
        });
    }

    /** Captura y verifica el pago de PayPal y lo registra en el pedido del taller. Idempotente por captura. */
    async capture(ctx: RequestContext, channelCode: string, paypalOrderId: string, orderId?: ID) {
        return this.connection.withTransaction(ctx, async tx => {
            const { child, channelId } = await this.sellerOrder(tx, ctx, channelCode, orderId);
            const settled = child.payments.filter(p => ['Settled', 'Authorized'].includes(p.state));
            if (settled.some(p => p.metadata?.paypalOrderId === paypalOrderId)) return true;
            if (child.state !== 'ArrangingPayment' || settled.length) throw new UserInputError('La parte de este taller ya está pagada o no admite pagos.');
            const credentials = await this.credentials(tx, channelId);
            let paypalOrder: unknown;
            try {
                paypalOrder = await captureOrRetrievePayPalOrder(credentials, paypalOrderId, this.fetchImpl);
            } catch (error) {
                Logger.warn(`PayPal del taller ${channelCode} (${paypalOrderId}): ${error instanceof Error ? error.message : String(error)}`, 'SellerPayPalService');
                throw new UserInputError('No se pudo confirmar el pago con PayPal.');
            }
            const verification = verifyPayPalOrder(paypalOrder, { amount: child.totalWithTax, currencyCode: child.currencyCode, orderCode: child.code });
            if (!verification.ok) throw new UserInputError(verification.reason);
            const result = await this.orders.addManualPaymentToOrder(tx, {
                orderId: child.id, method: SELLER_PAYPAL_METHOD, transactionId: verification.captureId,
                metadata: { paypalOrderId, environment: credentials.environment },
            });
            if (isGraphQlErrorResult(result)) throw new UserInputError(result.message);
            return true;
        });
    }
}
