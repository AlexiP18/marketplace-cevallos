import { Injectable } from '@nestjs/common';
import { Administrator, EventBus, isGraphQlErrorResult, NativeAuthenticationMethod, RequestContext, SessionService, TransactionalConnection, UserService } from '@vendure/core';
import { IsNull } from 'typeorm';
import { AdministratorPasswordResetEvent } from './events/administrator-password-reset.event';

/** Vigencia del enlace para administradores; Vendure usa 7 días para los clientes. */
export const ADMIN_RESET_TTL_MS = 60 * 60_000;

export type AdministratorPasswordResetError = 'INVALID_TOKEN' | 'EXPIRED_TOKEN' | 'PASSWORD_VALIDATION';
export type AdministratorPasswordResetResult = { success: boolean; errorCode: AdministratorPasswordResetError | null; message: string | null };

const INVALID = 'El enlace no es válido o ya se usó. Pide uno nuevo desde «¿Olvidaste tu contraseña?».';
const EXPIRED = 'El enlace venció. Pide uno nuevo desde «¿Olvidaste tu contraseña?».';
const failure = (errorCode: AdministratorPasswordResetError, message: string): AdministratorPasswordResetResult => ({ success: false, errorCode, message });

/**
 * ECOMM-132: «¿Olvidaste tu contraseña?» del dashboard. Usa el token de restablecimiento de Vendure, solo para
 * administradores (dueños, personal de taller y superadministrador), con vigencia de una hora.
 */
@Injectable()
export class AdministratorPasswordResetService {
    constructor(private connection: TransactionalConnection, private users: UserService, private sessions: SessionService, private events: EventBus) {}

    /** Siempre responde lo mismo, exista o no el correo, para no revelar qué cuentas hay. */
    async request(ctx: RequestContext, emailAddress: string): Promise<boolean> {
        const email = emailAddress.trim();
        if (!email || email.length > 254) return true;
        // Desde la Admin API, Vendure busca el correo solo entre administradores.
        const user = await this.users.setPasswordResetToken(ctx, email);
        if (!user) return true;
        const administrator = await this.connection.getRepository(ctx, Administrator).findOne({ where: { user: { id: user.id }, deletedAt: IsNull() } });
        if (administrator) await this.events.publish(new AdministratorPasswordResetEvent(ctx, user, administrator));
        return true;
    }

    async reset(ctx: RequestContext, token: string, password: string): Promise<AdministratorPasswordResetResult> {
        if (!token || token.length > 200) return failure('INVALID_TOKEN', INVALID);
        const method = await this.connection.getRepository(ctx, NativeAuthenticationMethod).createQueryBuilder('method')
            .innerJoinAndSelect('method.user', 'user')
            .innerJoin(Administrator, 'administrator', 'administrator.userId = user.id AND administrator.deletedAt IS NULL')
            .where('method.passwordResetToken = :token', { token })
            .andWhere('user.deletedAt IS NULL')
            .getOne();
        // Un token de cliente no sirve aquí: la tienda tiene su propio flujo.
        if (!method) return failure('INVALID_TOKEN', INVALID);
        // Vendure guarda el token en el método de acceso; su `updatedAt` es la hora en que se emitió.
        if (method.updatedAt.getTime() + ADMIN_RESET_TTL_MS < Date.now()) {
            await this.connection.getRepository(ctx, NativeAuthenticationMethod).update({ id: method.id }, { passwordResetToken: null });
            return failure('EXPIRED_TOKEN', EXPIRED);
        }
        const result = await this.users.resetPasswordByToken(ctx, token, password);
        if (isGraphQlErrorResult(result)) {
            const code = String(result.errorCode);
            if (code === 'PASSWORD_VALIDATION_ERROR') return failure('PASSWORD_VALIDATION', 'La nueva contraseña debe tener entre 8 y 72 caracteres.');
            if (code === 'PASSWORD_RESET_TOKEN_EXPIRED_ERROR') return failure('EXPIRED_TOKEN', EXPIRED);
            return failure('INVALID_TOKEN', INVALID);
        }
        // Quien tenía la contraseña anterior deja de tener acceso.
        await this.sessions.deleteSessionsByUser(ctx, result);
        return { success: true, errorCode: null, message: null };
    }
}
