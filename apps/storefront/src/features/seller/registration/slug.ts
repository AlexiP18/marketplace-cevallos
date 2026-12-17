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

/**
 * ECOMM-192: identificador que corresponde a un nombre comercial: sin tildes, en minúsculas, con guiones entre palabras
 * y sin guiones al inicio ni al final.
 */
export function slugFromName(name: string): string {
    return name
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+/, '')
        .slice(0, 60)
        .replace(/-+$/, '');
}

/**
 * ECOMM-192: el identificador sigue al nombre comercial al escribirlo, editarlo en medio, pegarlo o borrarlo, porque se
 * recalcula completo con cada cambio. Si el solicitante escribió otro identificador a mano, se respeta; al vaciarlo,
 * vuelve a seguir al nombre.
 */
export function followBusinessName(previousName: string, nextName: string, currentSlug: string): string {
    const following = !currentSlug || currentSlug === slugFromName(previousName);
    return following ? slugFromName(nextName) : currentSlug;
}
