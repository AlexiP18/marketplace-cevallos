/**
 * Búsqueda de texto sin distinguir tildes ni mayúsculas (ECOMM-213). Módulo puro, probado en tests/lib: lo usan las
 * preguntas frecuentes y la página 404.
 */

/** Una unidad por letra: la posición en el texto plegado es la misma que en el original. @param {string} text */
export function foldText(text) {
    return [...text].map(char => [...char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()][0] ?? char).join('');
}

/**
 * Partes del texto, con `hit` en las que coinciden con la búsqueda.
 * @param {string} text @param {string} query @returns {Array<{text: string, hit: boolean}>}
 */
export function highlightParts(text, query) {
    const term = foldText(query.trim());
    if (!term) return [{text, hit: false}];
    const chars = [...text], folded = foldText(text), size = [...term].length;
    /** @type {Array<{text: string, hit: boolean}>} */
    const parts = [];
    let from = 0;
    for (let at = folded.indexOf(term); at >= 0; at = folded.indexOf(term, at + term.length)) {
        // Se corta por letras y no por unidades de texto: una letra fuera del plano básico ocupa dos unidades.
        const start = [...folded.slice(0, at)].length;
        if (start > from) parts.push({text: chars.slice(from, start).join(''), hit: false});
        parts.push({text: chars.slice(start, start + size).join(''), hit: true});
        from = start + size;
    }
    if (from < chars.length) parts.push({text: chars.slice(from).join(''), hit: false});
    return parts;
}
