import { AuthenticationStrategy, ID, Injector, NativeAuthenticationStrategy, RequestContext, TransactionalConnection, User, UserInputError } from '@vendure/core';
import { NativeAuthenticationData } from '@vendure/core/dist/config/auth/native-authentication-strategy';
import { DocumentNode } from 'graphql';
import { SellerProfileStatus } from './types';

/** Mensajes de inicio de sesión según el estado del taller (auditoría S1). */
export const SELLER_LOGIN_MESSAGES: Record<string, string> = {
    [SellerProfileStatus.PENDING_APPROVAL]: 'Tu taller todavía está en revisión. Te avisaremos por correo cuando lo aprobemos.',
    [SellerProfileStatus.REJECTED]: 'La solicitud de tu taller no fue aprobada. Escríbenos desde «Ayuda y soporte» de la tienda si necesitas revisarla.',
    [SellerProfileStatus.SUSPENDED]: 'Tu taller está suspendido. Escríbenos desde «Ayuda y soporte» de la tienda.',
    // ECOMM-152: con el tercer strike, solo el GAD Cevallos decide si devuelve el acceso.
    [SellerProfileStatus.BLOCKED]: 'Tu taller acumuló 3 strikes y perdió el acceso al panel. Acércate al GAD Cevallos para aclarar los problemas: allí deciden si se restituye el acceso.',
};

/**
 * Estados de los talleres a los que pertenece un usuario, como dueño o como personal de bodega. Vacío si no es de
 * ningún taller (superadministrador o administrador de la plataforma).
 */
export async function sellerStatusesOfUser(ctx: RequestContext, connection: TransactionalConnection, userId: ID): Promise<string[]> {
    const rows: Array<{ status: string }> = await connection.getRepository(ctx, User).query(
        `SELECT sp.status FROM seller_profile sp JOIN administrator a ON a.id = sp."administratorId" WHERE a."userId" = $1 AND a."deletedAt" IS NULL
         UNION ALL
         SELECT sp.status FROM warehouse_user wu JOIN administrator a ON a.id = wu."administratorId" JOIN seller_profile sp ON sp.id = wu."sellerProfileId"
          WHERE a."userId" = $1 AND a."deletedAt" IS NULL`,
        [userId],
    );
    return rows.map(row => row.status);
}

/** Un usuario de taller solo entra si al menos uno de sus talleres está activo; devuelve el motivo si no. */
export function sellerLoginBlock(statuses: string[]): string | null {
    if (!statuses.length || statuses.includes(SellerProfileStatus.ACTIVE)) return null;
    return SELLER_LOGIN_MESSAGES[statuses[0]] ?? 'Tu taller no está activo.';
}

/**
 * Inicio de sesión del dashboard (auditoría S1): el de Vendure (usuario y contraseña), más el estado del taller. Un taller
 * pendiente, rechazado o suspendido no entra, aunque su cuenta exista. Se llama `native` para reemplazar al original.
 */
export class SellerStatusAuthenticationStrategy implements AuthenticationStrategy<NativeAuthenticationData> {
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

    /** Vendure la usa para comprobar la contraseña actual (p. ej. al cambiarla): se delega en la original. */
    verifyUserPassword(ctx: RequestContext, userId: ID, password: string): Promise<boolean> {
        return this.native.verifyUserPassword(ctx, userId, password);
    }

    /**
     * Con la contraseña correcta, un taller inactivo recibe el motivo como error: el dashboard muestra el mensaje de un
     * error, pero no el `authenticationError` de un resultado. Con la contraseña incorrecta sigue el error genérico.
     */
    async authenticate(ctx: RequestContext, data: NativeAuthenticationData): Promise<User | false> {
        const user = await this.native.authenticate(ctx, data);
        if (!user) return user;
        const block = sellerLoginBlock(await sellerStatusesOfUser(ctx, this.connection, user.id));
        if (block) throw new UserInputError(block);
        return user;
    }
}
