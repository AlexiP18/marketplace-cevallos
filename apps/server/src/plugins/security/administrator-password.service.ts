import { Injectable } from '@nestjs/common';
import { ForbiddenError, isGraphQlErrorResult, RequestContext, UserService } from '@vendure/core';

export type AdministratorPasswordChangeError = 'INVALID_CREDENTIALS' | 'PASSWORD_VALIDATION' | 'SAME_PASSWORD';
export type AdministratorPasswordChangeResult = { success: boolean; errorCode: AdministratorPasswordChangeError | null; message: string | null };

const failure = (errorCode: AdministratorPasswordChangeError, message: string): AdministratorPasswordChangeResult => ({ success: false, errorCode, message });

/**
 * ECOMM-114: el administrador cambia su contraseña solo si demuestra la actual. Vendure la verifica y aplica
 * la política de contraseñas (`passwordValidationStrategy`) en `UserService.updatePassword`.
 */
@Injectable()
export class AdministratorPasswordService {
    constructor(private users: UserService) {}

    async change(ctx: RequestContext, currentPassword: string, newPassword: string): Promise<AdministratorPasswordChangeResult> {
        if (!ctx.activeUserId) throw new ForbiddenError();
        if (currentPassword === newPassword) return failure('SAME_PASSWORD', 'La nueva contraseña debe ser distinta de la actual.');
        const result = await this.users.updatePassword(ctx, ctx.activeUserId, currentPassword, newPassword);
        if (isGraphQlErrorResult(result)) {
            // Vendure devuelve INVALID_CREDENTIALS_ERROR o PASSWORD_VALIDATION_ERROR (errores de la Shop API).
            if (String(result.errorCode) === 'PASSWORD_VALIDATION_ERROR') return failure('PASSWORD_VALIDATION', 'La nueva contraseña debe tener entre 8 y 72 caracteres.');
            return failure('INVALID_CREDENTIALS', 'La contraseña actual no es correcta.');
        }
        return { success: result === true, errorCode: null, message: null };
    }
}
