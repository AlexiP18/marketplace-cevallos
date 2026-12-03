import { AuthenticationStrategy, ID, Injector, NativeAuthenticationStrategy, OrderProcess, RequestContext, TransactionalConnection, User } from '@vendure/core';
import { NativeAuthenticationData } from '@vendure/core/dist/config/auth/native-authentication-strategy';
import { DocumentNode } from 'graphql';
import { isPasswordResetRequest } from '../security/api/customer-password-sessions.interceptor';
import { CUSTOMER_BLOCKED_CODE, CUSTOMER_BLOCKED_MESSAGE, CUSTOMER_SUSPENDED_CODE, CUSTOMER_SUSPENDED_MESSAGE, MAX_STRIKES } from './reputation-rules';

/** Strikes vigentes del cliente de un usuario de la tienda (ECOMM-152) y si el GAD Cevallos suspendió su cuenta (ECOMM-173). */
async function customerStanding(ctx: RequestContext, connection: TransactionalConnection, where: { userId: ID } | { customerId: ID }) {
    const [column, value] = 'userId' in where ? ['c."userId"', where.userId] : ['c.id', where.customerId];
    const [row] = await connection.getRepository(ctx, User).query(
        `SELECT (SELECT count(*)::int FROM marketplace_reputation_strike s WHERE s."customerId" = c.id AND s.target = 'CUSTOMER' AND s.status = 'ACTIVE') AS strikes,
                EXISTS (SELECT 1 FROM marketplace_reputation_case k WHERE k."customerId" = c.id AND k.suspended) AS suspended
           FROM customer c WHERE ${column} = $1 LIMIT 1`,
        [value],
    );
    return { strikes: Number(row?.strikes ?? 0), suspended: Boolean(row?.suspended) };
}

/** El usuario es un administrador (superadministrador, taller o personal de bodega) y no un cliente. */
async function isAdministratorUser(ctx: RequestContext, connection: TransactionalConnection, userId: ID) {
    const [row] = await connection.getRepository(ctx, User).query(`SELECT 1 FROM administrator WHERE "userId" = $1 AND "deletedAt" IS NULL LIMIT 1`, [userId]);
    return Boolean(row);
}

/**
 * Inicio de sesión de la tienda (ECOMM-152): el de Vendure (correo y contraseña), más la reputación. Con la contraseña
 * correcta, un cliente con 3 strikes recibe `CUSTOMER_BLOCKED` en `authenticationError` y la tienda le explica que se
 * acerque al GAD Cevallos. Con la contraseña incorrecta sigue el error genérico. Se llama `native` para reemplazar a
 * la original.
 */
export class CustomerReputationAuthenticationStrategy implements AuthenticationStrategy<NativeAuthenticationData> {
    readonly name = 'native';
    private native = new NativeAuthenticationStrategy();
    private connection: TransactionalConnection;

    async init(injector: Injector) {
        await this.native.init(injector);
        this.connection = injector.get(TransactionalConnection);
    }

    defineInputType(): DocumentNode {
        return this.native.defineInputType();
    }

    verifyUserPassword(ctx: RequestContext, userId: ID, password: string): Promise<boolean> {
        return this.native.verifyUserPassword(ctx, userId, password);
    }

    async authenticate(ctx: RequestContext, data: NativeAuthenticationData): Promise<User | false | string> {
        const user = await this.native.authenticate(ctx, data);
        if (!user) return user;
        // ECOMM-175 (auditoría N1): la tienda es solo para clientes. Vendure no separa las sesiones por API, así que la
        // sesión de un administrador o del usuario de un taller (también pendiente, suspendido o bloqueado) abierta aquí
        // serviría en el dashboard sin pasar por su control de estado. Se responde con el error genérico.
        if (await isAdministratorUser(ctx, this.connection, user.id)) return false;
        // ECOMM-175 (B8): al restablecer la contraseña, Vendure inicia sesión justo después y revierte el cambio si se
        // rechaza. Un cliente bloqueado o suspendido guarda su contraseña nueva; esa sesión se cierra enseguida
        // (`CustomerPasswordSessionsInterceptor`) y al ingresar ve por qué no puede entrar.
        if (isPasswordResetRequest(ctx.req)) return user;
        const standing = await customerStanding(ctx, this.connection, { userId: user.id });
        if (standing.suspended) return CUSTOMER_SUSPENDED_CODE;
        if (standing.strikes >= MAX_STRIKES) return CUSTOMER_BLOCKED_CODE;
        return user;
    }
}

let connection: TransactionalConnection;

/** Un cliente bloqueado por strikes no pasa a pagar, aunque conserve un carrito de antes del bloqueo. */
export const reputationOrderProcess: OrderProcess<string> = {
    init(injector) { connection = injector.get(TransactionalConnection); },
    async onTransitionStart(_from, to, { ctx, order }) {
        if (to !== 'ArrangingPayment' || !order.customerId) return;
        const standing = await customerStanding(ctx, connection, { customerId: order.customerId });
        if (standing.suspended) return CUSTOMER_SUSPENDED_MESSAGE;
        if (standing.strikes >= MAX_STRIKES) return CUSTOMER_BLOCKED_MESSAGE;
    },
};
