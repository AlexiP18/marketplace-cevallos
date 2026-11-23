/**
 * Preferencias de compra en el navegador. Los sonidos vienen activados (ECOMM-115): solo se apagan si el comprador
 * los desactivó (`soundChosen`). Antes se guardaba `sound: false` por defecto al marcar un favorito, así que ese
 * valor sin `soundChosen` no cuenta como una decisión del comprador.
 */
export const EMPTY_PREFERENCES = {sound: true, soundChosen: false, saved: []};

/** @typedef {{id: string, name: string, slug: string, image?: string}} SavedProduct */

/** Foto del favorito: una URL https o una ruta del propio sitio; cualquier otra cosa se descarta. */
export function safeSavedImage(value) {
    if (typeof value !== 'string' || !value || value.length > 500) return undefined;
    if (value.startsWith('/') && !value.startsWith('//')) return value;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost') ? value : undefined;
    } catch {
        return undefined;
    }
}

/** @returns {{sound: boolean, soundChosen: boolean, saved: SavedProduct[]}} */
export function parsePreferences(raw) {
    try {
        const value = JSON.parse(raw || 'null');
        if (!value || typeof value !== 'object') return EMPTY_PREFERENCES;
        const seen = new Set();
        const saved = (Array.isArray(value.saved) ? value.saved : []).filter(item => {
            if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 100 ||
                typeof item.name !== 'string' || !item.name.trim() || item.name.length > 160 ||
                typeof item.slug !== 'string' || item.slug.length > 200 || !/^[\p{L}\p{N}_-]+$/u.test(item.slug) || seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
        }).slice(0, 30).map(({id, name, slug, image}) => {
            const photo = safeSavedImage(image);
            return photo ? {id, name, slug, image: photo} : {id, name, slug};
        });
        const soundChosen = value.soundChosen === true;
        return {sound: soundChosen ? value.sound === true : true, soundChosen, saved};
    } catch {
        return EMPTY_PREFERENCES;
    }
}

/** @param {SavedProduct[]} saved @param {SavedProduct} product */
export function toggleSaved(saved, product) {
    if (saved.some(item => item.id === product.id)) return saved.filter(item => item.id !== product.id);
    const image = safeSavedImage(product.image);
    const entry = image ? {id: product.id, name: product.name, slug: product.slug, image} : {id: product.id, name: product.name, slug: product.slug};
    return [entry, ...saved].slice(0, 30);
}
