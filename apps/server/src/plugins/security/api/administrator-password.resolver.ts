import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import gql from 'graphql-tag';
import { AdministratorPasswordService } from '../administrator-password.service';

export const administratorPasswordApiExtensions = gql`
    type AdministratorPasswordChangeResult {
        success: Boolean!
        errorCode: String
        message: String
    }
    extend type Mutation {
        "Cambia la contraseña del administrador activo después de verificar la actual (ECOMM-114)."
        changeActiveAdministratorPassword(currentPassword: String!, newPassword: String!): AdministratorPasswordChangeResult!
    }
`;

@Resolver()
export class AdministratorPasswordResolver {
    constructor(private passwords: AdministratorPasswordService) {}

    @Transaction()
    @Mutation()
    @Allow(Permission.Owner)
    changeActiveAdministratorPassword(@Ctx() ctx: RequestContext, @Args() args: { currentPassword: string; newPassword: string }) {
        return this.passwords.change(ctx, args.currentPassword, args.newPassword);
    }
}
