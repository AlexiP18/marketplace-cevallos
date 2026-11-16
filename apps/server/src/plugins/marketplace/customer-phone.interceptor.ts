import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { UserInputError } from '@vendure/core';
import { cleanEcuadorId, ecuadorIdError } from '../shared/ecuador-id';
import { formatEcuadorMobile } from '../shared/ecuador-mobile';

/**
 * Mutaciones de la Shop API con los datos del propio cliente. Vendure 3.7 llama `updateCustomer` a la actualización
 * de la cuenta (antes `updateActiveCustomer`); la Admin API también tiene `updateCustomer`, por eso se comprueba que
 * el esquema sea el de la tienda.
 */
const REGISTRATION = 'registerCustomerAccount';
const UPDATES = new Set(['updateCustomer', 'updateActiveCustomer']);
const PHONE_FORMAT = 'El celular debe tener 10 dígitos, empezar con 09 y seguir el formato 096 264 6958.';
const PHONE_REQUIRED = 'El celular es obligatorio: ingresa un celular de Ecuador, por ejemplo 096 264 6958.';

type CustomerInput = { phoneNumber?: string | null; customFields?: { identificacion?: string | null } | null };

/**
 * ECOMM-70 y ECOMM-82: el celular del cliente es obligatorio al registrarse y no puede borrarse al actualizar la cuenta.
 * Se guarda como `09X XXX XXXX`. La cédula o el RUC se guardan sin espacios, puntos ni guiones (vacío: sin
 * identificación) y se validan aquí, porque Vendure no valida `phoneNumber` ni los campos personalizados del registro.
 */
@Injectable()
export class CustomerPhoneInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler) {
        if (context.getType<string>() !== 'graphql') return next.handle();
        const gql = GqlExecutionContext.create(context);
        const info = gql.getInfo();
        if (info?.operation.operation !== 'mutation' || info.parentType?.name !== 'Mutation') return next.handle();
        const registration = info.fieldName === REGISTRATION;
        if (!registration && !(UPDATES.has(info.fieldName) && isShopSchema(info.schema))) return next.handle();
        const input = gql.getArgs().input as CustomerInput | undefined;
        if (!input) return next.handle();

        if (registration && (typeof input.phoneNumber !== 'string' || !input.phoneNumber.trim())) throw new UserInputError(PHONE_REQUIRED);
        if (typeof input.phoneNumber === 'string') {
            if (!input.phoneNumber.trim()) throw new UserInputError(PHONE_REQUIRED);
            const phone = formatEcuadorMobile(input.phoneNumber);
            if (!phone) throw new UserInputError(PHONE_FORMAT);
            input.phoneNumber = phone;
        }
        const id = input.customFields?.identificacion;
        if (input.customFields && typeof id === 'string') {
            // Vendure no valida los campos personalizados de RegisterCustomerInput: se valida aquí en ambas mutaciones.
            const clean = cleanEcuadorId(id.trim());
            const error = clean ? ecuadorIdError(clean) : undefined;
            if (error) throw new UserInputError(error);
            input.customFields.identificacion = clean || null;
        }
        return next.handle();
    }
}

/** Solo la Shop API tiene `registerCustomerAccount`. */
function isShopSchema(schema: { getMutationType?: () => { getFields: () => Record<string, unknown> } | null | undefined } | undefined) {
    return Boolean(schema?.getMutationType?.()?.getFields()[REGISTRATION]);
}
