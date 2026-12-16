/**
 * ECOMM-230: permisos de los perfiles de bodega y lo que cada uno puede hacer, compartidos por el servidor
 * (`WarehouseUserService`) y la matriz de solo lectura de «Usuarios del almacén». Sin dependencias del servidor: el
 * navegador también lo importa.
 *
 * El perfil ADMINISTRADOR es el rol del dueño del taller (`DEFAULT_SELLER_PERMISSIONS` o `sellerPermissions` del
 * plugin); `test/warehouse-role-matrix-ecomm230.test.cjs` comprueba que tiene todos los permisos de la matriz.
 */
export type WarehouseRoleCode = 'ADMINISTRADOR' | 'BODEGUERO' | 'DESPACHADOR';

/** ReadChannel (ECOMM-107): el dashboard lista los canales del usuario al arrancar. */
export const WAREHOUSE_STAFF_PERMISSIONS = {
    BODEGUERO: ['Authenticated', 'ReadChannel', 'ReadCatalog', 'ReadProduct', 'ReadAsset', 'ReadOrder'],
    DESPACHADOR: ['Authenticated', 'ReadChannel', 'ReadOrder', 'ManageWarehouseDispatch'],
} as const satisfies Record<Exclude<WarehouseRoleCode, 'ADMINISTRADOR'>, readonly string[]>;

export interface WarehouseCapability {
    id: string;
    group: string;
    label: string;
    detail: string;
    /** Permiso que exige el servidor para esta acción (las guardas `@Allow` de los resolvers del almacén). */
    permission: string;
}

export const WAREHOUSE_CAPABILITIES: readonly WarehouseCapability[] = [
    { id: 'consult', group: 'Consulta', label: 'Ver inventario, kardex, perchas y pedidos', detail: 'Pares por percha, movimientos y pedidos del canal.', permission: 'ReadOrder' },
    { id: 'catalog-read', group: 'Consulta', label: 'Ver catálogo e imágenes', detail: 'Modelos, variantes y fotos, sin editarlos.', permission: 'ReadProduct' },
    { id: 'stock', group: 'Bodega', label: 'Recibir, ubicar, mover y contar pares', detail: 'Recepción, etiquetas, traslados y conteos.', permission: 'ReadProduct' },
    { id: 'dispatch', group: 'Pagos y despacho', label: 'Validar comprobantes y despachar pedidos', detail: 'Comprobantes, guías, facturas y envío comunitario.', permission: 'ManageWarehouseDispatch' },
    { id: 'catalog-edit', group: 'Administración', label: 'Editar catálogo, precios e imágenes', detail: 'Crear y modificar modelos, variantes y fotos.', permission: 'UpdateProduct' },
    { id: 'stock-admin', group: 'Administración', label: 'Ajustar stock, aplicar conteos y dar de baja', detail: 'También crear y editar perchas.', permission: 'UpdateSeller' },
    { id: 'users', group: 'Administración', label: 'Gestionar usuarios del almacén', detail: 'Agregar, editar y desactivar accesos.', permission: 'UpdateSeller' },
];

/** El dueño tiene todas las capacidades; los demás perfiles, las de sus permisos. */
export function roleCan(role: WarehouseRoleCode, capability: WarehouseCapability): boolean {
    if (role === 'ADMINISTRADOR') return true;
    return (WAREHOUSE_STAFF_PERMISSIONS[role] as readonly string[]).includes(capability.permission);
}
