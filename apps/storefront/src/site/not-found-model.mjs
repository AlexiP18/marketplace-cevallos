/**
 * Sugerencias de la página 404 (ECOMM-213, de «Not Found» de devl.dev). Módulo puro, probado en tests/site.
 * @typedef {{title: string, href: string, section: string}} SitePage
 */
import {foldText} from '../lib/text-match.mjs';

/** Distancia de edición entre dos textos. @param {string} a @param {string} b */
export function distance(a, b) {
    const row = Array.from({length: b.length + 1}, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
        let previous = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const current = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
            previous = current;
        }
    }
    return row[b.length];
}

/**
 * La página conocida más parecida a la ruta, o nada si ninguna se parece de verdad.
 * @param {string} path @param {SitePage[]} pages
 */
export function suggestPage(path, pages) {
    // Una ruta muy larga no es un error de tipeo, y compararla con cada página costaría tiempo al navegador.
    if (path.length < 2 || path.length > 120) return null;
    const wanted = foldText(path);
    let best = null, score = Infinity;
    for (const page of pages) {
        const value = distance(wanted, foldText(page.href));
        if (value < score) { score = value; best = page; }
    }
    return score <= Math.min(Math.max(2, Math.round(path.length * 0.2)), Math.ceil(path.length / 2)) ? best : null;
}

/** Páginas que contienen lo buscado, por título o sección. @param {string} query @param {SitePage[]} pages */
export function searchPages(query, pages, take = 5) {
    const term = foldText(query.trim());
    return term ? pages.filter(page => foldText(`${page.title} ${page.section}`).includes(term)).slice(0, take) : [];
}
