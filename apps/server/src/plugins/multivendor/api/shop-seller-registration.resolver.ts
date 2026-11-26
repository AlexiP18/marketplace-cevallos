import { Args, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, Product, RequestContext } from '@vendure/core';
import { SellerProfileService } from '../services/seller-profile.service';
import { SellerRegistrationService } from '../services/seller-registration.service';
import { SellerConsentService } from '../services/seller-consent.service';
import { RegisterSellerInput } from '../types';

@Resolver()
export class ShopSellerRegistrationResolver {
    constructor(
        private sellerRegistrationService: SellerRegistrationService,
        private sellerProfileService: SellerProfileService,
        private consents: SellerConsentService,
    ) {}

    @Allow(Permission.Public)
    @Query()
    sellerLegalDocuments() {
        return this.consents.documents();
    }

    @Allow(Permission.Public)
    @Query()
    legalDocument(@Args('code') code: string) {
        return this.consents.document(code);
    }

    @Allow(Permission.Public)
    @Query()
    sellerBankAccountAvailable(@Ctx() ctx: RequestContext, @Args('bankName') bankName: string, @Args('accountNumber') accountNumber: string) {
        return this.sellerRegistrationService.isBankAccountAvailable(ctx, bankName, accountNumber);
    }

    @Allow(Permission.Public)
    @Query()
    sellerJndaAvailable(@Ctx() ctx: RequestContext, @Args('value') value: string) {
        return this.sellerRegistrationService.isJndaAvailable(ctx, value);
    }

    @Allow(Permission.Public)
    @Mutation()
    async registerSeller(
        @Ctx() ctx: RequestContext,
        @Args('input') input: RegisterSellerInput,
    ) {
        return this.sellerRegistrationService.registerSeller(ctx, input);
    }

    @Allow(Permission.Public)
    @Query()
    async sellerProfileBySlug(
        @Ctx() ctx: RequestContext,
        @Args('slug') slug: string,
    ) {
        return this.sellerProfileService.findActiveBySlug(ctx, slug);
    }

    @Allow(Permission.Public)
    @Query()
    async activeSellerProfiles(
        @Ctx() ctx: RequestContext,
        @Args() args: { options?: any },
    ) {
        return this.sellerProfileService.findActive(ctx, args.options);
    }

    @Allow(Permission.Public)
    @Query()
    productWorkshopContacts(@Ctx() ctx: RequestContext, @Args('productIds') productIds: string[]) {
        return this.sellerProfileService.productWorkshopContacts(ctx, productIds);
    }

    @Allow(Permission.Public)
    @Query()
    productWorkshops(@Ctx() ctx: RequestContext, @Args('productIds') productIds: string[]) {
        return this.sellerProfileService.productWorkshops(ctx, productIds);
    }

    @Allow(Permission.Public)
    @Query()
    workshopProductCounts(@Ctx() ctx: RequestContext) {
        return this.sellerProfileService.workshopProductCounts(ctx);
    }

    @Allow(Permission.Public)
    @Query()
    financialInstitutionNames(@Ctx() ctx: RequestContext) {
        return this.sellerProfileService.activeFinancialInstitutionNames(ctx);
    }
}

/** Taller público dueño del producto en la Shop API (nulo si no hay un único taller activo). */
@Resolver('Product')
export class ShopProductWorkshopResolver {
    constructor(private sellerProfileService: SellerProfileService) {}

    @ResolveField()
    workshop(@Ctx() ctx: RequestContext, @Parent() product: Product) {
        return this.sellerProfileService.findActiveOwnerOfProduct(ctx, product.id);
    }
}
