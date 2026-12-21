#!/usr/bin/env node
/**
 * ECOMM-245: genera `src/features/seller/workshops/cevallos-map.ts`, el plano de calles del encabezado de Talleres.
 *
 *   node scripts/cevallos-map.mjs [osm.json]
 *
 * Sin archivo, consulta Overpass (OpenStreetMap). Los datos son © los colaboradores de OpenStreetMap, con licencia ODbL:
 * la página los atribuye y enlaza a openstreetmap.org/copyright.
 */
import {readFile, writeFile} from 'node:fs/promises';

const BOX = {south: -1.3660, west: -78.6320, north: -1.3450, east: -78.5880};
/** Esquina superior izquierda del dibujo y unidades por grado: una unidad son 1,11 m. */
const ORIGIN = {lat: -1.3480, lon: -78.6260};
const UNITS = 100000;
const KX = Math.cos(1.356 * Math.PI / 180);
/** Recorte del dibujo, en unidades. */
const VIEW = {x: 560, y: 400, width: 3200, height: 700};

const QUERY = `[out:json][timeout:60];
(
  way["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|service|trunk|track)$"](${BOX.south},${BOX.west},${BOX.north},${BOX.east});
  way["leisure"="park"](${BOX.south},${BOX.west},${BOX.north},${BOX.east});
  way["railway"~"^(rail|station)$"](${BOX.south},${BOX.west},${BOX.north},${BOX.east});
);
out geom;`;

/**
 * Calles del centro que el plano puede resaltar: nombre en OpenStreetMap, nombre para mostrar, otras grafías de las
 * direcciones de los talleres y dónde va su rótulo (punto y ángulo, en unidades del dibujo).
 */
const STREETS = [
    {osm: '13 de Mayo', name: '13 de Mayo', aliases: [], label: [762, 640, 87]},
    {osm: '24 de Mayo', name: '24 de Mayo', aliases: [], label: [990, 622, 68]},
    {osm: 'Gonzales Suarez', name: 'Gonzales Suárez', aliases: ['González Suárez', 'Gonzalez Suares', 'Gonzáles Suárez'], label: [890, 488, -18]},
    {osm: 'Juan Elias Bucheli', name: 'Juan Elías Bucheli', aliases: ['Elías Bucheli', 'Juan Elías Buchely'], label: [887, 645, 70]},
    {osm: 'Felipa Real', name: 'Felipa Real', aliases: ['Filipa Real'], label: [1246, 561, -25]},
    {osm: 'Martinez', name: 'Martínez', aliases: [], label: [1010, 834, -16]},
    {osm: 'Juan Guevara', name: 'Juan Guevara', aliases: [], label: [1200, 437, -19]},
    {osm: 'Manuel Vargas', name: 'Manuel Vargas', aliases: [], label: [730, 729, -24]},
    {osm: 'Corina Sanchez', name: 'Corina Sánchez', aliases: [], label: [960, 937, -21]},
    {osm: 'Policarpa Tinajero', name: 'Policarpa Tinajero', aliases: [], label: [1205, 870, 66]},
    {osm: 'Avenida Oriente', name: 'Avenida Oriente', aliases: ['Av. Oriente'], label: [1390, 580, -27]},
];
const CLASSES = {primary: 'main', trunk: 'main', secondary: 'main', tertiary: 'avenue', residential: 'street', unclassified: 'street', living_street: 'street', pedestrian: 'street', service: 'lane', track: 'lane'};

const project = ({lat, lon}) => [(lon - ORIGIN.lon) * KX * UNITS, (ORIGIN.lat - lat) * UNITS];

/** Douglas-Peucker: quita los puntos que se apartan menos de `tolerance` unidades de la recta. */
function simplify(points, tolerance) {
    if (points.length < 3) return points;
    const [ax, ay] = points[0], [bx, by] = points.at(-1);
    const length = Math.hypot(bx - ax, by - ay) || 1;
    let far = 0, index = 0;
    for (let i = 1; i < points.length - 1; i++) {
        const [x, y] = points[i];
        const distance = length === 1 ? Math.hypot(x - ax, y - ay) : Math.abs((by - ay) * x - (bx - ax) * y + bx * ay - by * ax) / length;
        if (distance > far) {far = distance; index = i;}
    }
    if (far <= tolerance) return [points[0], points.at(-1)];
    return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

/** Trazo con movimientos relativos y sin espacios de más, para que pese poco. */
function path(points, close = false) {
    const rounded = points.map(([x, y]) => [Math.round(x), Math.round(y)]);
    let text = `M${rounded[0][0]} ${rounded[0][1]}l`;
    for (let i = 1; i < rounded.length; i++) {
        const dx = rounded[i][0] - rounded[i - 1][0], dy = rounded[i][1] - rounded[i - 1][1];
        if (!dx && !dy) continue;
        text += `${i > 1 && dx >= 0 ? ' ' : ''}${dx}${dy >= 0 ? ' ' : ''}${dy}`;
    }
    return text.replace(/l$/, '') + (close ? 'z' : '');
}

const inView = points => points.some(([x, y]) => x > VIEW.x - 20 && x < VIEW.x + VIEW.width + 20 && y > VIEW.y - 20 && y < VIEW.y + VIEW.height + 20);

async function load(file) {
    if (file) return JSON.parse(await readFile(file, 'utf8'));
    const response = await fetch('https://overpass-api.de/api/interpreter', {method: 'POST', headers: {'User-Agent': 'storefront-map-build'}, body: new URLSearchParams({data: QUERY})});
    if (!response.ok) throw new Error(`Overpass respondió ${response.status}. Vuelve a intentarlo en unos minutos.`);
    return response.json();
}

const data = await load(process.argv[2]);
const roads = {main: '', avenue: '', street: '', lane: ''};
const named = new Map(STREETS.map(street => [street.osm, '']));
let rail = '', station = '', parks = '';
for (const way of data.elements.filter(element => element.type === 'way' && element.geometry)) {
    const points = way.geometry.filter(Boolean).map(project);
    if (!inView(points)) continue;
    const {highway, railway, leisure, name} = way.tags;
    if (leisure === 'park') parks += path(points, true);
    else if (railway === 'station') station += path(points, true);
    else if (railway) rail += path(simplify(points, 1.5));
    else {
        const line = path(simplify(points, highway === 'service' || highway === 'track' ? 3 : 2));
        roads[CLASSES[highway]] += line;
        if (named.has(name)) named.set(name, named.get(name) + line);
    }
}

const date = (data.osm3s?.timestamp_osm_base ?? new Date().toISOString()).slice(0, 10);
const quote = text => `'${text.replace(/'/g, "\\'")}'`;
const out = `/**
 * Plano de calles del centro de Cevallos (ECOMM-245). Archivo generado con \`node scripts/cevallos-map.mjs\`: para
 * cambiarlo, edita ese script y vuelve a generarlo.
 *
 * © los colaboradores de OpenStreetMap, licencia ODbL (https://www.openstreetmap.org/copyright). Datos del ${date}.
 */

/** Recorte del dibujo, en unidades: 1 unidad = 1,11 m. */
export const MAP_VIEW = {x: ${VIEW.x}, y: ${VIEW.y}, width: ${VIEW.width}, height: ${VIEW.height}} as const;

/** Trazos por tipo de vía, de la más ancha a la más angosta. */
export const MAP_ROADS = {
${Object.entries(roads).map(([key, value]) => `    ${key}: ${quote(value)},`).join('\n')}
} as const;
export const MAP_RAIL = ${quote(rail)};
export const MAP_STATION = ${quote(station)};
export const MAP_PARKS = ${quote(parks)};

export interface MapStreet {
    name: string;
    /** Otras formas de escribir la calle en las direcciones de los talleres. */
    aliases: readonly string[];
    path: string;
    label: {x: number; y: number; angle: number};
}

/** Calles que el plano puede resaltar y rotular. */
export const MAP_STREETS: readonly MapStreet[] = [
${STREETS.map(street => `    {name: ${quote(street.name)}, aliases: [${street.aliases.map(quote).join(', ')}], path: ${quote(named.get(street.osm))}, label: {x: ${street.label[0]}, y: ${street.label[1]}, angle: ${street.label[2]}}},`).join('\n')}
];
`;
for (const street of STREETS) if (!named.get(street.osm)) throw new Error(`OpenStreetMap no trae la calle «${street.osm}»`);
await writeFile(new URL('../src/features/seller/workshops/cevallos-map.ts', import.meta.url), out);
console.log(`Plano generado: ${(out.length / 1024).toFixed(1)} KB, datos del ${date}.`);
