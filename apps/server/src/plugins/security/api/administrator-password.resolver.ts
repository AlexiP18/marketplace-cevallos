import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import gql from 'graphql-tag';
import { AdministratorPasswordService } from '../administrator-password.service';
import { AdministratorPasswordResetService } from '../administrator-password-reset.service';

export const administratorPasswordApiExtensions = gql`
    type AdministratorPasswordChangeResult {
        success: Boolean!
        errorCode: String
        message: String
    }
    extend type Mutation {
        "Cambia la contraseña del administrador activo después de verificar la actual (ECOMM-114)."
        changeActiveAdministratorPassword(currentPassword: String!, newPassword: String!): AdministratorPasswordChangeResult!
        "Envía al correo del administrador un enlace para restablecer su contraseña; responde igual si el correo no existe (ECOMM-132)."
        requestAdministratorPasswordReset(emailAddress: String!): Boolean!
        "Guarda la nueva contraseña con el enlace del correo y cierra las sesiones abiertas de esa cuenta (ECOMM-132)."
        resetAdministratorPassword(token: String!, password: String!): AdministratorPasswordChangeResult!
    }
`;

@Resolver()
export class AdministratorPasswordResolver {
    constructor(private passwords: AdministratorPasswordService, private resets: AdministratorPasswordResetService) {}

    @Transaction()
    @Mutation()
    @Allow(Permission.Owner)
    changeActiveAdministratorPassword(@Ctx() ctx: RequestContext, @Args() args: { currentPassword: string; newPassword: string }) {
        return this.passwords.change(ctx, args.currentPassword, args.newPassword);
    }

    @Transaction()
    @Mutation()
    @Allow(Permission.Public)
    requestAdministratorPasswordReset(@Ctx() ctx: RequestContext, @Args() args: { emailAddress: string }) {
        return this.resets.request(ctx, args.emailAddress);
    }

    @Transaction()
    @Mutation()
    @Allow(Permission.Public)
    resetAdministratorPassword(@Ctx() ctx: RequestContext, @Args() args: { token: string; password: string }) {
        return this.resets.reset(ctx, args.token, args.password);
    }
}
