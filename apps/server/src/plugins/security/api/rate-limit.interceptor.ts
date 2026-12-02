import { CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor, OnApplicationShutdown } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { UserInputError } from '@vendure/core';
import IORedis from 'ioredis';
import { Observable, catchError, from, mergeMap, throwError } from 'rxjs';
import { isErrorResult, RATE_LIMIT_MESSAGE, RATE_LIMIT_RULES, RateLimiter, type Reservation } from '../rate-limit';
import { RedisRateLimiter } from '../redis-rate-limit';
import { SECURITY_OPTIONS, SecurityOptions } from '../security.options';

type Limiter = { reserve(field: string, args: Record<string, any>, request: { authorization: string; ip: string }): Reservation | null | Promise<Reservation | null> };

/**
 * Límite de intentos en inicio de sesión, restablecimiento, registros, comprobantes y cupones (auditoría S5). Revisa el
 * límite antes de ejecutar y, al terminar, registra si la operación falló o tuvo éxito. ECOMM-176 (N3): con Redis
 * configurado los contadores se comparten entre procesos y sobreviven a un reinicio; sin Redis, quedan en memoria.
 */
@Injectable()
export class RateLimitInterceptor implements NestInterceptor, OnApplicationShutdown {
    private redis?: IORedis;
    private limiter: Limiter;

    constructor(@Inject(SECURITY_OPTIONS) options: SecurityOptions) {
        if (options?.rateLimitRedis) {
            const { prefix, ...connection } = options.rateLimitRedis;
            // Sin cola offline y con tiempo máximo por comando: si Redis cae, se responde con el límite en memoria.
            this.redis = new IORedis({ ...connection, lazyConnect: false, enableOfflineQueue: false, maxRetriesPerRequest: 1, commandTimeout: 2000 });
            this.redis.on('error', () => undefined);
            this.limiter = new RedisRateLimiter(this.redis, prefix);
        } else {
            this.limiter = new RateLimiter();
        }
    }

    async onApplicationShutdown() {
        await this.redis?.quit().catch(() => undefined);
    }

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo<{ fieldName: string; parentType?: { name: string } }>();
        if (info?.parentType?.name !== 'Mutation' || !RATE_LIMIT_RULES[info.fieldName]) return next.handle();
        const req = gql.getContext<{ req?: { headers?: Record<string, unknown>; ip?: string } }>()?.req;
        const request = { authorization: String(req?.headers?.authorization ?? ''), ip: String(req?.ip ?? '') };
        const field = info.fieldName;
        const args = gql.getArgs();
        return from(Promise.resolve(this.limiter.reserve(field, args, request))).pipe(mergeMap(reservation => {
            if (!reservation) return throwError(() => new UserInputError(RATE_LIMIT_MESSAGE));
            // Los resolvers de Vendure devuelven una promesa: se espera el resultado para saber si falló.
            return next.handle().pipe(
                mergeMap(async pending => {
                    const result = await pending;
                    reservation.settle(isErrorResult(result) ? 'failure' : 'success');
                    return result;
                }),
                catchError(error => {
                    reservation.settle('failure');
                    return throwError(() => error);
                }),
            );
        }));
    }
}
