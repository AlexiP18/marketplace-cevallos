/** Utilidades de interfaz compartidas por varias extensiones del dashboard; no dependen del backend. */
export function isSuperadmin(channels: ReadonlyArray<{ permissions: readonly string[] }> | undefined) {
    return channels?.some(channel => channel.permissions.includes('SuperAdmin')) ?? false;
}
