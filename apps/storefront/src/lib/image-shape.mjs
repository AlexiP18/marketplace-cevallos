/**
 * ECOMM-219: en la descripción de un producto, una imagen con ancho y alto toma esa forma y recorta lo que sobra, como en
 * el editor del dashboard. Sin esto, `height: auto` devuelve la foto a su proporción original. Recibe el HTML que ya
 * limpió DOMPurify: los atributos vienen entre comillas dobles y el estilo que se agrega solo lleva números.
 *
 * @param {string} html
 */
export function imageShapeStyle(html) {
    return html.replace(/<img((?:[^>"]|"[^"]*")*)>/g, (tag, attributes) => {
        const values = Object.fromEntries([...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
        const width = pixels(values.width);
        const height = pixels(values.height);
        return width && height ? `<img${attributes.replace(/\s*\/$/, '')} style="aspect-ratio:${width}/${height};object-fit:cover">` : tag;
    });
}

/** @param {string | undefined} value */
const pixels = value => /^\d{1,4}$/.test(value ?? '') ? Number(value) : 0;
