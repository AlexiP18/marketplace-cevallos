import { AuthenticationStrategy, ID, Injector, NativeAuthenticationStrategy, OrderProcess, RequestContext, TransactionalConnection, User } from '@vendure/core';
import { NativeAuthenticationData } from '@vendure/core/dist/config/auth/native-authentication-strategy';
import { DocumentNode } from 'graphql';
import { CUSTOMER_BLOCKED_CODE, CUSTOMER_BLOCKED_MESSAGE, MAX_STRIKES } from './reputation-rules';

/** Strikes vigentes del cliente de un usuario de la tienda (ECOMM-152). */
async function activeCustomerStrikes(ctx: RequestContext, connection: TransactionalConnection, where: { userId: ID } | { customerId: ID }) {
    const [column, value] = 'userId' in where ? ['c."userId"', where.userId] : ['c.id', where.customerId];
    const [row] = await connection.getRepository(ctx, User).query(
        `SELECT count(*)::int AS count FROM marketplace_reputation_strike s JOIN customer c ON c.id = s."customerId"
          WHERE ${column} = $1 AND s.target = 'CUSTOMER' AND s.status = 'ACTIVE'`,
        [value],
    );
    return Number(row?.count ?? 0);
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
        if ((await activeCustomerStrikes(ctx, this.connection, { userId: user.id })) >= MAX_STRIKES) return CUSTOMER_BLOCKED_CODE;
        return user;
    }
}

let connection: TransactionalConnection;

/** Un cliente bloqueado por strikes no pasa a pagar, aunque conserve un carrito de antes del bloqueo. */
export const reputationOrderProcess: OrderProcess<string> = {
    init(injector) { connection = injector.get(TransactionalConnection); },
    async onTransitionStart(_from, to, { ctx, order }) {
        if (to !== 'ArrangingPayment' || !order.customerId) return;
        if ((await activeCustomerStrikes(ctx, connection, { customerId: order.customerId })) >= MAX_STRIKES) return CUSTOMER_BLOCKED_MESSAGE;
    },
};
