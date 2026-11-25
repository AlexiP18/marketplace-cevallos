import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { UserInputError } from '@vendure/core';
import { RATE_LIMIT_MESSAGE, RATE_LIMIT_RULES, RateLimiter } from '../rate-limit';

/** Límite de intentos en registro, inicio de sesión, restablecimiento de contraseña y comprobantes (auditoría S5). */
@Injectable()
export class RateLimitGuard implements CanActivate {
    private limiter = new RateLimiter();

    canActivate(context: ExecutionContext): boolean {
        if (context.getType<string>() !== 'graphql') return true;
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo<{ fieldName: string; parentType?: { name: string } }>();
        if (info?.parentType?.name !== 'Mutation' || !RATE_LIMIT_RULES[info.fieldName]) return true;
        const authorization = String(gql.getContext<{ req?: { headers?: Record<string, unknown> } }>()?.req?.headers?.authorization ?? '');
        if (!this.limiter.allow(info.fieldName, gql.getArgs(), authorization)) throw new UserInputError(RATE_LIMIT_MESSAGE);
        return true;
    }
}
