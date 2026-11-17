/** Sin tildes ni mayúsculas, para que «produccion» encuentre «BANCO DE LA PRODUCCION S.A.» (ECOMM-95). */
export const institutionSearchKey = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');

/** Cada palabra escrita debe aparecer en el nombre: «coop ambato» encuentra «COOPERATIVA … AMBATO LTDA». */
export function filterInstitution(name: string, query: string) {
    const words = institutionSearchKey(query).split(/\s+/).filter(Boolean);
    const key = institutionSearchKey(name);
    return words.every(word => key.includes(word));
}
