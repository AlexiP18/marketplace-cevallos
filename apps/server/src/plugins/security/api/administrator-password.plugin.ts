import type { VendureConfig } from '@vendure/core';
import { GraphQLError, Kind, valueFromASTUntyped, type DocumentNode, type FragmentDefinitionNode, type OperationDefinitionNode, type SelectionSetNode } from 'graphql';

/**
 * ECOMM-114: `updateActiveAdministrator` de Vendure cambia la contraseña sin pedir la actual. La contraseña
 * solo se cambia con `changeActiveAdministratorPassword`, que la verifica.
 *
 * Recorre también los fragmentos (`...F` y `... on Mutation`) y calcula el `input` con las variables enviadas y sus
 * valores por defecto, para que ninguna forma de escribir la mutación se salte la regla.
 */
export function changesPasswordWithoutVerification(
    operation: OperationDefinitionNode | null | undefined,
    variables: Record<string, unknown> | undefined,
    document?: DocumentNode,
) {
    if (operation?.operation !== 'mutation') return false;
    const fragments = new Map<string, FragmentDefinitionNode>();
    for (const definition of document?.definitions ?? []) {
        if (definition.kind === Kind.FRAGMENT_DEFINITION) fragments.set(definition.name.value, definition);
    }
    const values: Record<string, unknown> = {};
    for (const definition of operation.variableDefinitions ?? []) {
        if (definition.defaultValue) values[definition.variable.name.value] = valueFromASTUntyped(definition.defaultValue);
    }
    Object.assign(values, variables ?? {});
    const visited = new Set<string>();
    const inspect = (selectionSet: SelectionSetNode): boolean => selectionSet.selections.some(selection => {
        if (selection.kind === Kind.INLINE_FRAGMENT) return inspect(selection.selectionSet);
        if (selection.kind === Kind.FRAGMENT_SPREAD) {
            const name = selection.name.value;
            const fragment = fragments.get(name);
            if (!fragment || visited.has(name)) return false;
            visited.add(name);
            return inspect(fragment.selectionSet);
        }
        if (selection.name.value !== 'updateActiveAdministrator') return false;
        const input = selection.arguments?.find(argument => argument.name.value === 'input')?.value;
        if (!input) return false;
        const value = valueFromASTUntyped(input, values) as { password?: unknown } | null | undefined;
        return typeof value === 'object' && value !== null && hasValue(value.password);
    });
    return inspect(operation.selectionSet);
}

const hasValue = (value: unknown) => value !== undefined && value !== null && value !== '';

export function administratorPasswordPlugin(): NonNullable<VendureConfig['apiOptions']['apolloServerPlugins']>[number] {
    return {
        async requestDidStart() {
            return {
                async didResolveOperation({ operation, request, document }) {
                    if (changesPasswordWithoutVerification(operation, request.variables, document)) {
                        throw new GraphQLError('Para cambiar la contraseña indica la actual en «Cambiar contraseña».', { extensions: { code: 'BAD_USER_INPUT' } });
                    }
                },
            };
        },
    };
}
