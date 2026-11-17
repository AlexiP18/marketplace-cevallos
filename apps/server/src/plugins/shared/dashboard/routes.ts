/**
 * El árbol de rutas tipado de TanStack se genera al compilar el dashboard y no existe al tipar
 * las extensiones por separado, así que no conoce los parámetros de rutas como `/seller-profiles/$id`.
 * Este helper concentra esa limitación: los valores se siguen exigiendo como cadenas y el router
 * valida las rutas en tiempo de ejecución.
 */
export function routeParams<T extends Record<string, string>>(params: T): never {
    return params as never;
}
