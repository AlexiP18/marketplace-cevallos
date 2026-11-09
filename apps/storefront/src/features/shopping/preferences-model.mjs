export const EMPTY_PREFERENCES = {sound: false, saved: []};

/** @typedef {{id: string, name: string, slug: string}} SavedProduct */

/** @returns {{sound: boolean, saved: SavedProduct[]}} */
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
        }).slice(0, 30).map(({id, name, slug}) => ({id, name, slug}));
        return {sound: value.sound === true, saved};
    } catch {
        return EMPTY_PREFERENCES;
    }
}

/** @param {SavedProduct[]} saved @param {SavedProduct} product */
export function toggleSaved(saved, product) {
    return saved.some(item => item.id === product.id)
        ? saved.filter(item => item.id !== product.id)
        : [product, ...saved].slice(0, 30);
}
