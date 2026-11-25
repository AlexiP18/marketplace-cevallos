import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { UserInputError } from '@vendure/core';
import { Observable, catchError, mergeMap, throwError } from 'rxjs';
import { isErrorResult, RATE_LIMIT_MESSAGE, RATE_LIMIT_RULES, RateLimiter } from '../rate-limit';

/**
 * Límite de intentos en inicio de sesión, restablecimiento, registros y comprobantes (auditoría S5). Revisa el límite
 * antes de ejecutar y, al terminar, registra si la operación falló o tuvo éxito.
 */
@Injectable()
export class RateLimitInterceptor implements NestInterceptor {
    private limiter = new RateLimiter();

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo<{ fieldName: string; parentType?: { name: string } }>();
        if (info?.parentType?.name !== 'Mutation' || !RATE_LIMIT_RULES[info.fieldName]) return next.handle();
        const req = gql.getContext<{ req?: { headers?: Record<string, unknown>; ip?: string } }>()?.req;
        const request = { authorization: String(req?.headers?.authorization ?? ''), ip: String(req?.ip ?? '') };
        const field = info.fieldName;
        const args = gql.getArgs();
        if (this.limiter.blocked(field, args, request)) return throwError(() => new UserInputError(RATE_LIMIT_MESSAGE));
        // Los resolvers de Vendure devuelven una promesa: se espera el resultado para saber si falló.
        return next.handle().pipe(
            mergeMap(async pending => {
                const result = await pending;
                this.limiter.record(field, args, request, isErrorResult(result) ? 'failure' : 'success');
                return result;
            }),
            catchError(error => {
                this.limiter.record(field, args, request, 'failure');
                return throwError(() => error);
            }),
        );
    }
}
