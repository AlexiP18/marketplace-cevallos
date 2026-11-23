import type { VendureConfig } from '@vendure/core';
import { GraphQLError, Kind, type ArgumentNode, type OperationDefinitionNode } from 'graphql';

/**
 * ECOMM-114: `updateActiveAdministrator` de Vendure cambia la contraseña sin pedir la actual. La contraseña
 * solo se cambia con `changeActiveAdministratorPassword`, que la verifica.
 */
export function changesPasswordWithoutVerification(operation: OperationDefinitionNode | null | undefined, variables: Record<string, unknown> | undefined) {
    if (operation?.operation !== 'mutation') return false;
    return operation.selectionSet.selections.some(selection => {
        if (selection.kind !== Kind.FIELD || selection.name.value !== 'updateActiveAdministrator') return false;
        const input = selection.arguments?.find((argument: ArgumentNode) => argument.name.value === 'input')?.value;
        if (input?.kind === Kind.OBJECT) {
            const password = input.fields.find(field => field.name.value === 'password')?.value;
            if (!password || password.kind === Kind.NULL) return false;
            if (password.kind === Kind.VARIABLE) return hasValue(variables?.[password.name.value]);
            return password.kind !== Kind.STRING || password.value !== '';
        }
        if (input?.kind === Kind.VARIABLE) {
            const value = variables?.[input.name.value];
            return typeof value === 'object' && value !== null && hasValue((value as { password?: unknown }).password);
        }
        return false;
    });
}

const hasValue = (value: unknown) => value !== undefined && value !== null && value !== '';

export function administratorPasswordPlugin(): NonNullable<VendureConfig['apiOptions']['apolloServerPlugins']>[number] {
    return {
        async requestDidStart() {
            return {
                async didResolveOperation({ operation, request }) {
                    if (changesPasswordWithoutVerification(operation, request.variables)) {
                        throw new GraphQLError('Para cambiar la contraseña indica la actual en «Cambiar contraseña».', { extensions: { code: 'BAD_USER_INPUT' } });
                    }
                },
            };
        },
    };
}
