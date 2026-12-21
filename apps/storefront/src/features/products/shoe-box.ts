/**
 * ECOMM-245: contorno del calzado en una foto de estudio, para apoyar la suela en una línea y quitar los márgenes
 * blancos sin recortar el archivo. Módulo puro: recibe los píxeles y devuelve porcentajes listos para CSS.
 */

export interface ShoeBox {
    /** Ancho del calzado dividido para su alto. */
    ratio: number;
    /** Ancho de la foto completa, en % del ancho del calzado. */
    width: number;
    /** Dónde empieza la foto respecto del calzado, en % de su ancho y de su alto. */
    left: number;
    top: number;
    /** Cuánto aclarar la foto para que su fondo quede blanco y desaparezca al multiplicarla con el papel. */
    brightness: number;
}

interface Region {area: number; x0: number; y0: number; x1: number; y1: number}

/** Luminosidad mínima del fondo: más oscuro, no es una foto de estudio. */
const PAPER_MIN = 205;
/** Cuánto más oscuro o más colorido que el fondo debe ser un píxel para contar como calzado. */
const DARKER = 22;
const COLORED = 26;
/** Parte del borde de la foto que puede ocupar el calzado; con más, hay una escena detrás. */
const BUSY_EDGE = .3;

const round = (value: number) => Math.round(value * 100) / 100;

/** Regiones de píxeles vecinos que son calzado (o su sombra, o una mancha), con su tamaño y sus límites. */
function regions(isShoe: (index: number) => boolean, w: number, h: number): {list: Region[]; label: Int32Array} {
    const total = w * h;
    const label = new Int32Array(total).fill(-1);
    const list: Region[] = [];
    const pending: number[] = [];
    for (let start = 0; start < total; start++) {
        if (label[start] >= 0 || !isShoe(start)) continue;
        const region: Region = {area: 0, x0: w, y0: h, x1: 0, y1: 0};
        label[start] = list.length;
        pending.push(start);
        while (pending.length) {
            const index = pending.pop()!;
            const x = index % w;
            const y = (index - x) / w;
            region.area++;
            region.x0 = Math.min(region.x0, x);
            region.x1 = Math.max(region.x1, x);
            region.y0 = Math.min(region.y0, y);
            region.y1 = Math.max(region.y1, y);
            for (const next of [x > 0 ? index - 1 : -1, x < w - 1 ? index + 1 : -1, index - w, index + w]) {
                if (next < 0 || next >= total || label[next] >= 0 || !isShoe(next)) continue;
                label[next] = list.length;
                pending.push(next);
            }
        }
        list.push(region);
    }
    return {list, label};
}

/**
 * Caja del calzado en una foto de fondo claro. Devuelve `null` si no se puede medir: fondo oscuro, una escena detrás
 * o ningún contorno. Conserva las partes sueltas (una suela blanca puede quedar separada del resto) y descarta las
 * motas y las rayas del borde de la foto.
 */
export function measureShoe(pixels: ArrayLike<number>, w: number, h: number, channels = 3): ShoeBox | null {
    const total = w * h;
    if (w < 8 || h < 8 || pixels.length < total * channels) return null;
    const light = new Float32Array(total);
    const chroma = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
        const r = pixels[i * channels], g = pixels[i * channels + 1], b = pixels[i * channels + 2];
        light[i] = .2126 * r + .7152 * g + .0722 * b;
        chroma[i] = Math.max(r, g, b) - Math.min(r, g, b);
    }
    const margin = Math.max(2, Math.round(Math.min(w, h) * .02));
    const edge: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (x < margin || y < margin || x >= w - margin || y >= h - margin) edge.push(y * w + x);
    }
    const tones = edge.map(index => light[index]).sort((a, b) => a - b);
    const paper = tones[Math.floor((tones.length - 1) * .15)];
    if (paper < PAPER_MIN) return null;
    const isShoe = (index: number) => light[index] < paper - DARKER || chroma[index] > COLORED;
    if (edge.filter(isShoe).length / edge.length > BUSY_EDGE) return null;

    const {list, label} = regions(isShoe, w, h);
    if (!list.length) return null;
    const main = list.reduce((largest, region) => region.area > largest.area ? region : largest);
    const speck = Math.max(10, total * .0002);
    const isEdgeLine = (r: Region) => (r.x0 === 0 || r.y0 === 0 || r.x1 === w - 1 || r.y1 === h - 1) && Math.min(r.x1 - r.x0, r.y1 - r.y0) < margin;
    const keep = list.map(region => region === main || (region.area >= speck && !isEdgeLine(region)));

    const rows = new Uint32Array(h);
    const columns = new Uint32Array(w);
    for (let i = 0; i < total; i++) {
        if (label[i] < 0 || !keep[label[i]]) continue;
        columns[i % w]++;
        rows[(i - i % w) / w]++;
    }
    // Una fila o columna con pocos píxeles es el borde difuso de la sombra, no el calzado.
    const x0 = columns.findIndex(count => count >= h * .015);
    const x1 = columns.findLastIndex(count => count >= h * .015);
    const y0 = rows.findIndex(count => count >= w * .025);
    const y1 = rows.findLastIndex(count => count >= w * .025);
    if (x0 < 0 || y0 < 0) return null;
    const boxWidth = x1 - x0 + 1;
    const boxHeight = y1 - y0 + 1;
    return {
        ratio: round(boxWidth / boxHeight),
        width: round(w / boxWidth * 100),
        left: round(-x0 / boxWidth * 100),
        top: round(-y0 / boxHeight * 100),
        brightness: round(Math.min(255 / paper, 1.25)),
    };
}
