/**
 * ECOMM-134: el identificador de la tienda solo admite letras minúsculas, números y guiones. Mientras se escribe, las
 * tildes se quitan, los espacios y guiones bajos pasan a guion y el resto de caracteres se descarta. El guion final se
 * conserva para poder seguir escribiendo; el esquema exige el formato completo al avanzar.
 */
export function sanitizeSlugInput(value: string): string {
    return value
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[\s_]+/g, '-')
        .replace(/[^a-z0-9-]/g, '')
        .replace(/-{2,}/g, '-')
        .replace(/^-/, '')
        .slice(0, 60);
}
