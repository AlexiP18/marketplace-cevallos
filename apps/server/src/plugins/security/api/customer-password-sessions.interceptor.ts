import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthenticatedSession, ConfigService, ID, Logger, TransactionalConnection } from '@vendure/core';
import { internal_getRequestContext } from '@vendure/core/dist/api/common/request-context';
import { In, Not } from 'typeorm';
import { Observable, from, mergeMap } from 'rxjs';

/**
 * Marca de la petición de `resetPassword` de la tienda. La estrategia de inicio de sesión de la tienda la lee para no
 * frenar a un cliente bloqueado o suspendido al guardar su contraseña nueva (ECOMM-175, B8): Vendure inicia sesión
 * después de cambiarla y, si la estrategia la rechaza, revierte el cambio. Esa sesión se cierra enseguida aquí.
 */
export const PASSWORD_RESET_REQUEST = Symbol.for('calzarte.passwordReset');

export function isPasswordResetRequest(req: unknown): boolean {
    return Boolean(req && (req as Record<symbol, unknown>)[PASSWORD_RESET_REQUEST]);
}

type Result = { errorCode?: string; id?: ID; identifier?: string; success?: boolean } | boolean | null | undefined;

/** Resultado correcto: el usuario de la sesión nueva (`resetPassword`) o `Success` / `true` (`updateCustomerPassword`). */
const succeeded = (result: Result) => result === true
    || (typeof result === 'object' && !!result && !result.errorCode && (!('success' in result) || result.success === true));

/**
 * ECOMM-175 (auditoría B4): al cambiar la contraseña de un cliente, quien tenía la anterior pierde el acceso.
 * - `resetPassword` (enlace del correo): se cierran todas sus sesiones, también la que abre Vendure; la tienda lleva a
 *   «Ingresar».
 * - `updateCustomerPassword` (Mi perfil): se cierran las demás y se conserva la de quien la cambió.
 * Igual que el restablecimiento del dashboard (`AdministratorPasswordResetService`). Solo en la Shop API.
 */
@Injectable()
export class CustomerPasswordSessionsInterceptor implements NestInterceptor {
    constructor(private connection: TransactionalConnection, private config: ConfigService) {}

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo();
        if (info?.parentType?.name !== 'Mutation' || !['resetPassword', 'updateCustomerPassword'].includes(info.fieldName)) return next.handle();
        if (!info.schema?.getMutationType?.()?.getFields().registerCustomerAccount) return next.handle();
        const req = gql.getContext().req;
        const reset = info.fieldName === 'resetPassword';
        if (reset && req) (req as Record<symbol, unknown>)[PASSWORD_RESET_REQUEST] = true;
        return next.handle().pipe(mergeMap(pending => from((async () => {
            const result = (await pending) as Result;
            try {
                if (reset && succeeded(result) && typeof result === 'object' && result?.id) await this.closeSessions(result.id);
                if (!reset && succeeded(result)) {
                    const ctx = internal_getRequestContext(req, context);
                    if (ctx?.activeUserId) await this.closeSessions(ctx.activeUserId, ctx.session?.token);
                }
            } catch (error) {
                Logger.error(`No se pudieron cerrar las sesiones tras cambiar la contraseña: ${error instanceof Error ? error.message : String(error)}`, 'CustomerPasswordSessions');
            }
            return result;
        })())));
    }

    /** Borra las sesiones del usuario (menos `keepToken`) y las quita de la caché de sesiones. */
    private async closeSessions(userId: ID, keepToken?: string) {
        const repo = this.connection.rawConnection.getRepository(AuthenticatedSession);
        const sessions = await repo.find({ where: { user: { id: userId }, ...(keepToken ? { token: Not(keepToken) } : {}) } });
        if (!sessions.length) return;
        await repo.delete({ id: In(sessions.map(session => session.id)) });
        const cache = this.config.authOptions.sessionCacheStrategy;
        for (const session of sessions) await cache.delete(session.token);
    }
}
