/**
 * ECOMM-133: dirección de Ecuador en tres campos (calle principal, número y calle secundaria). Vendure guarda una sola
 * línea, `streetLine1`, con el formato habitual «Av. Amazonas N34-12 y Av. República».
 */
export const STREET_LIMITS = {mainStreet: 100, streetNumber: 20, crossStreet: 100};

const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

/** Une los tres campos; el número y la calle secundaria son opcionales. */
export function composeStreet({mainStreet, streetNumber, crossStreet}) {
    const main = clean(mainStreet);
    const number = clean(streetNumber);
    const cross = clean(crossStreet);
    return [main, number].filter(Boolean).join(' ') + (cross ? ` y ${cross}` : '');
}

/**
 * Separa una línea guardada para volver a mostrarla en los tres campos. Si no sigue el formato, queda entera como
 * calle principal.
 */
export function splitStreet(line) {
    const value = clean(line);
    const match = /^(.+?)(?:\s+((?:[A-Za-z]{1,3}\s?)?\d[\w-]*|S\/N))?\s+y\s+(.+)$/i.exec(value);
    if (!match) return {mainStreet: value, streetNumber: '', crossStreet: ''};
    return {mainStreet: match[1], streetNumber: match[2] ?? '', crossStreet: match[3]};
}
