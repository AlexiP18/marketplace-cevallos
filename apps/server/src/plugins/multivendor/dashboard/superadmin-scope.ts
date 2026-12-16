import { isSuperadmin } from '../../shared/dashboard/permissions';

export { isSuperadmin };
export const superadminVisibleSections = new Set(['insights', 'customers', 'multivendor', 'footwear-statistics']);
const allowedPaths = ['/shipping', '/customers', '/customer-groups', '/seller-profiles', '/financial-institutions', '/iva', '/estadisticas-calzado', '/profile', '/reviews', '/support', '/reputation', '/coupons', '/campaigns'];

export function landingPath(channels: ReadonlyArray<{ permissions: readonly string[] }> | undefined) {
    if (isSuperadmin(channels)) return '/seller-profiles';
    if (channels?.some(channel => channel.permissions.includes('UpdateSeller'))) return '/products';
    if (channels?.some(channel => channel.permissions.includes('ReadProduct'))) return '/warehouse/receipts';
    if (channels?.some(channel => channel.permissions.includes('ReadOrder'))) return '/warehouse/dispatch';
    return null;
}

/**
 * Destino al entrar con otra cuenta en el mismo navegador. El `?redirect=` del login conserva la
 * página de la sesión anterior (p. ej. `/seller-profiles` del superadministrador); solo se respeta
 * cuando vuelve a entrar la misma cuenta.
 */
export function landingAfterAccountSwitch(
    previousAdministratorId: string | null | undefined,
    currentAdministratorId: string,
    channels: ReadonlyArray<{ permissions: readonly string[] }> | undefined,
) {
    if (!previousAdministratorId || previousAdministratorId === currentAdministratorId) return null;
    return landingPath(channels);
}

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * La página de bienvenida (Vendedores, Productos…) se abre una sola vez por sesión de cada administrador en la pestaña,
 * al entrar. Después, `/` es «Perspectivas» y debe abrirse normalmente (ECOMM-75).
 */
export function shouldRedirectToLanding(path: string, userId: string | undefined, landedUserId: string | null) {
    return !!userId && path === '/' && landedUserId !== userId;
}

export function superadminCanVisit(path: string) {
    return path === '/' || allowedPaths.some(allowed => matches(path, allowed));
}

/**
 * Páginas que solo administra el superadministrador: vendedores y canales de Configuración, el listado de
 * vendedores, el catálogo de instituciones financieras y Ayuda y soporte (ECOMM-139). Un almacén edita sus datos en
 * «Mi almacén».
 */
export const warehouseHiddenPaths = ['/sellers', '/channels', '/seller-profiles', '/financial-institutions', '/support'];

export function warehouseCanVisit(path: string) {
    return !warehouseHiddenPaths.some(hidden => matches(path, hidden));
}
