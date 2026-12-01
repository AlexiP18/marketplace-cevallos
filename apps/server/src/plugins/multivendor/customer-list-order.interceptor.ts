import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

type ListOptions = { sort?: Record<string, unknown> | null } | null | undefined;

/**
 * ECOMM-174: en «Clientes» del dashboard (consulta `customers` de la Admin API) los clientes creados recientemente
 * van primero. Solo cuando la consulta no pide otro orden: si se ordena por una columna, se respeta.
 */
export function withNewestCustomersFirst<T extends ListOptions>(options: T): T | { sort: { createdAt: 'DESC' } } {
    if (options?.sort && Object.keys(options.sort).length) return options;
    return { ...(options ?? {}), sort: { createdAt: 'DESC' } };
}

@Injectable()
export class CustomerListOrderInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler) {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo();
        // Solo la Admin API tiene `customers` en Query.
        if (info?.operation.operation !== 'query' || info.parentType?.name !== 'Query' || info.fieldName !== 'customers') return next.handle();
        const args = gql.getArgs() as { options?: ListOptions };
        args.options = withNewestCustomersFirst(args.options) as ListOptions;
        return next.handle();
    }
}
