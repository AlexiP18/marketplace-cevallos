import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, type ID, Permission, RequestContext, Transaction } from '@vendure/core';
import { type SaveWorkshopCatalogValueInput, WorkshopVocabularyService } from '../services/workshop-vocabulary.service';

/** ECOMM-186: valores propios del taller activo (estilos, suelas, capellada y rangos de talla). */
@Resolver()
export class WorkshopVocabularyResolver {
    constructor(private vocabulary: WorkshopVocabularyService) {}

    @Query()
    @Allow(Permission.ReadCatalog, Permission.ReadProduct)
    workshopCatalogValues(@Ctx() ctx: RequestContext) {
        return this.vocabulary.list(ctx);
    }

    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateCatalog, Permission.UpdateProduct, Permission.CreateProduct)
    saveWorkshopCatalogValue(@Ctx() ctx: RequestContext, @Args() args: { input: SaveWorkshopCatalogValueInput }) {
        return this.vocabulary.save(ctx, args.input);
    }

    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateCatalog, Permission.UpdateProduct, Permission.CreateProduct)
    deleteWorkshopCatalogValue(@Ctx() ctx: RequestContext, @Args() args: { id: ID }) {
        return this.vocabulary.remove(ctx, args.id);
    }
}
