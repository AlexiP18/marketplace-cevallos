import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { internal_getRequestContext } from '@vendure/core/dist/api/common/request-context';
import { PurchaseStateService } from './purchase-state.service';

/** Mutaciones de la Shop API que cambian los datos personales del cliente (nombre, celular, cédula o RUC y correo). */
const PROFILE_UPDATES = new Set(['updateCustomer', 'updateActiveCustomer', 'requestUpdateCustomerEmailAddress']);

/**
 * ECOMM-170: con una compra en proceso el cliente no cambia sus datos personales. El taller los usa para verificar el
 * comprobante, facturar y despachar. La contraseña y las direcciones siguen libres. La Admin API también tiene
 * `updateCustomer`; solo se frena el de la tienda (la que tiene `registerCustomerAccount`).
 */
@Injectable()
export class CustomerProfileLockInterceptor implements NestInterceptor {
    constructor(private purchases: PurchaseStateService) {}

    async intercept(context: ExecutionContext, next: CallHandler) {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo();
        if (info?.operation.operation !== 'mutation' || info.parentType?.name !== 'Mutation' || !PROFILE_UPDATES.has(info.fieldName)) return next.handle();
        if (!info.schema?.getMutationType?.()?.getFields().registerCustomerAccount) return next.handle();
        await this.purchases.assertProfileEditable(internal_getRequestContext(gql.getContext().req, context));
        return next.handle();
    }
}
