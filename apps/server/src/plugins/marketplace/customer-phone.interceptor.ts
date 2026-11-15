import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { UserInputError } from '@vendure/core';
import { formatEcuadorMobile } from '../shared/ecuador-mobile';

/** Mutaciones de la Shop API (la Admin API no las tiene) que reciben el teléfono del propio cliente. */
const CUSTOMER_MUTATIONS = new Set(['registerCustomerAccount', 'updateActiveCustomer']);

/**
 * ECOMM-70: el teléfono del cliente, si se envía, debe ser un celular de Ecuador y se guarda como `09X XXX XXXX`.
 * Vendure no valida `phoneNumber`; se normaliza aquí antes de que lo procese su resolver. Vacío lo deja sin teléfono.
 */
@Injectable()
export class CustomerPhoneInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler) {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo();
        if (info?.operation.operation !== 'mutation' || info.parentType?.name !== 'Mutation' || !CUSTOMER_MUTATIONS.has(info.fieldName)) return next.handle();
        const input = gql.getArgs().input as { phoneNumber?: string | null } | undefined;
        if (input && typeof input.phoneNumber === 'string') {
            if (!input.phoneNumber.trim()) input.phoneNumber = '';
            else {
                const phone = formatEcuadorMobile(input.phoneNumber);
                if (!phone) throw new UserInputError('El celular debe tener 10 dígitos, empezar con 09 y seguir el formato 096 264 6958.');
                input.phoneNumber = phone;
            }
        }
        return next.handle();
    }
}
