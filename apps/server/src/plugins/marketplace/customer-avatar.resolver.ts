import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext, Transaction } from '@vendure/core';
import gql from 'graphql-tag';
import { CustomerAvatarService } from './customer-avatar.service';

export const customerAvatarShopSchema = gql`
    extend type Query {
        "ECOMM-228: foto de perfil del cliente con sesión, como data URL WebP de 320 px, o null."
        activeCustomerAvatar: String
    }
    extend type Mutation {
        "ECOMM-228: guarda la foto recortada (data URL JPG, PNG o WebP de hasta 512 KB) y devuelve la versión guardada."
        updateActiveCustomerAvatar(image: String!): String!
        removeActiveCustomerAvatar: Boolean!
    }
`;

@Resolver()
export class CustomerAvatarResolver {
    constructor(private avatars: CustomerAvatarService) {}

    @Allow(Permission.Owner) @Query()
    activeCustomerAvatar(@Ctx() ctx: RequestContext) { return this.avatars.get(ctx); }

    @Transaction() @Allow(Permission.Owner) @Mutation()
    updateActiveCustomerAvatar(@Ctx() ctx: RequestContext, @Args('image') image: string) { return this.avatars.set(ctx, image); }

    @Transaction() @Allow(Permission.Owner) @Mutation()
    removeActiveCustomerAvatar(@Ctx() ctx: RequestContext) { return this.avatars.remove(ctx); }
}
