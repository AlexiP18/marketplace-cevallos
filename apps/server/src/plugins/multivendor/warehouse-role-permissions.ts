/**
 * Lista de permisos de los roles de bodega guardada en `role.permissions` (simple-array de TypeORM: texto separado por
 * comas), ECOMM-107. Sin dependencias: la usa la migración que añade ReadChannel a los roles existentes.
 *
 * Vive fuera de `src/migrations`: TypeORM trata cada exportación de un archivo de migración como una migración y
 * rechaza las que no terminan en un timestamp.
 */
const READ_CHANNEL = 'ReadChannel';

const split = (permissions: string | null) => (permissions ?? '').split(',').map(item => item.trim()).filter(Boolean);

/** Añade ReadChannel sin duplicarlo ni dejar comas sobrantes. */
export function withReadChannel(permissions: string | null): string {
    const list = split(permissions);
    return (list.includes(READ_CHANNEL) ? list : [...list, READ_CHANNEL]).join(',');
}

export function withoutReadChannel(permissions: string | null): string {
    return split(permissions).filter(item => item !== READ_CHANNEL).join(',');
}
