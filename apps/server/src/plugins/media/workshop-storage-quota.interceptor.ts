import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { internal_getRequestContext } from '@vendure/core/dist/api/common/request-context';

import { WorkshopStorageService } from './workshop-storage.service';

/**
 * ECOMM-105: antes de `createAssets` de la Admin API comprueba el cupo de imágenes del taller activo. Vendure no tiene
 * otro punto previo a la subida con el canal disponible: la estrategia de almacenamiento no recibe el contexto.
 */
@Injectable()
export class WorkshopStorageQuotaInterceptor implements NestInterceptor {
    constructor(private storage: WorkshopStorageService) {}

    async intercept(context: ExecutionContext, next: CallHandler) {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo();
        if (info?.operation.operation !== 'mutation' || info.parentType?.name !== 'Mutation' || info.fieldName !== 'createAssets') return next.handle();
        await this.storage.assertCanUpload(internal_getRequestContext(gql.getContext().req, context));
        return next.handle();
    }
}
