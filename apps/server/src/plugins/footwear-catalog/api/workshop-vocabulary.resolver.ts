import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Allow, Ctx, type ID, Permission, RequestContext, Transaction } from '@vendure/core';
import type { VocabularyKind } from '../catalog-vocabulary';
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

    /** ECOMM-187: muestra u oculta un valor en las listas del taller. */
    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateCatalog, Permission.UpdateProduct, Permission.CreateProduct)
    setWorkshopCatalogValueHidden(@Ctx() ctx: RequestContext, @Args() args: { kind: VocabularyKind; value: string; hidden: boolean }) {
        return this.vocabulary.setHidden(ctx, args.kind, args.value, args.hidden);
    }

    /** ECOMM-187: elimina un valor común solo para el taller activo. */
    @Mutation()
    @Transaction()
    @Allow(Permission.UpdateCatalog, Permission.UpdateProduct, Permission.CreateProduct)
    removeCommonWorkshopCatalogValue(@Ctx() ctx: RequestContext, @Args() args: { kind: VocabularyKind; value: string }) {
        return this.vocabulary.removeCommon(ctx, args.kind, args.value);
    }
}
