/**
 * Calles del plano que tienen talleres (ECOMM-245), según la dirección que cada taller muestra en la tienda. Módulo
 * puro, sin importaciones, para probarlo sin Next ni Vendure.
 */

interface Street {name: string; aliases: readonly string[]}

/** Otras ciudades: «24 de Mayo, Ambato» no es la calle de Cevallos. */
const OTHER_TOWNS = /\b(?:quito|guayaquil|cuenca|ambato|pelileo|quero|riobamba|latacunga|banos|tisaleo|mocha|salcedo|patate)\b/;

/** Minúsculas, sin tildes y con un espacio entre palabras: «Av. 13 de MAYO, S/N» queda «av 13 de mayo s n». */
export function plainAddress(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/**
 * Calles con talleres y cuántos hay en cada una, de más a menos. Busca el nombre completo de la calle («13 de mayo» no
 * coincide con «3 de mayo»). Un taller en una esquina cuenta en sus dos calles.
 */
export function workshopStreets<T extends Street>(addresses: readonly string[], streets: readonly T[]): Array<{street: T; workshops: number}> {
    const local = addresses.map(plainAddress).filter(address => address && (!OTHER_TOWNS.test(address) || /\bcevallos\b/.test(address)));
    return streets.map(street => {
        const names = [street.name, ...street.aliases].map(name => ` ${plainAddress(name)} `);
        return {street, workshops: local.filter(address => names.some(name => ` ${address} `.includes(name))).length};
    }).filter(({workshops}) => workshops > 0).sort((a, b) => b.workshops - a.workshops);
}
