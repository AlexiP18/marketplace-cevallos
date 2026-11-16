import { Args, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, Permission, RequestContext } from '@vendure/core';
import { PublicCatalogService } from '../services/public-catalog.service';
import { FootwearSearchInput } from '../services/catalog-attribute';
import { CatalogAttribute } from '../services/catalog-attribute';

@Resolver()
export class FootwearFiltersResolver {
    constructor(private catalog: CatalogAttribute, private publicCatalog: PublicCatalogService) {}
    @Query() @Allow(Permission.Public)
    calzarteCatalog(@Ctx() ctx: RequestContext, @Args('input') input: FootwearSearchInput) { return this.publicCatalog.list(ctx, input); }
    @Query() @Allow(Permission.Public)
    footwearFilterValues(@Ctx() ctx: RequestContext, @Args() args: { collectionSlug?: string | null; workshop?: string | null }) {
        return this.catalog.filterValues(ctx, { collectionSlug: args.collectionSlug, workshop: args.workshop });
    }
}
