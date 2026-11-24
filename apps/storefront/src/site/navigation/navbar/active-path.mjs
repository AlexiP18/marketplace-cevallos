/**
 * La sección del menú está activa en su propia página y en sus subpáginas: «Talleres» en `/es/workshops/nike`,
 * «Hombre» en `/es/collection/hombre`. El inicio (`/es`) solo coincide consigo mismo.
 * @param {string | null} pathname
 * @param {string} href
 */
export function isActiveNavPath(pathname, href) {
    if (!pathname) return false;
    const clean = path => path.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
    const current = clean(pathname);
    const target = clean(href);
    if (/^\/[a-z]{2}$/.test(target)) return current === target;
    return current === target || current.startsWith(`${target}/`);
}
