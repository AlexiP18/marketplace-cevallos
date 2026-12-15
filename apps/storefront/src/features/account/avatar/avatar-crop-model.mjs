/**
 * ECOMM-228: cálculo del recorte circular de la foto de perfil, sin DOM, para probarlo aparte.
 *
 * La foto se ve en un círculo de `view` px. Con zoom 1 el lado corto de la foto (ya girada) llena el círculo; el zoom
 * la agranda hasta 3 veces. El desplazamiento se limita para que la foto cubra siempre el círculo entero.
 */
export const OUTPUT_SIZE = 320;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
export const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 512 * 1024;
export const SOURCE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Problema del archivo elegido, o null si se puede recortar. */
export function sourceProblem(file) {
    if (!SOURCE_TYPES.includes(file.type)) return 'type';
    if (file.size > MAX_SOURCE_BYTES) return 'size';
    return null;
}

export const clampZoom = zoom => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number.isFinite(zoom) ? zoom : MIN_ZOOM));

/** Medidas de la foto girada `rotation` grados (múltiplo de 90). */
export function rotatedSize(width, height, rotation) {
    return Math.abs(rotation % 180) === 90 ? {width: height, height: width} : {width, height};
}

/** Escala de la foto en el círculo y desplazamiento máximo en cada eje. */
export function cropFrame({width, height, rotation, zoom, view}) {
    const turned = rotatedSize(width, height, rotation);
    const scale = (view / Math.min(turned.width, turned.height)) * clampZoom(zoom);
    return {scale, maxX: Math.max(0, (turned.width * scale - view) / 2), maxY: Math.max(0, (turned.height * scale - view) / 2)};
}

/** Desplazamiento dentro de los límites: la foto nunca deja ver el fondo dentro del círculo. */
export function clampOffset(offset, frame) {
    const clamp = (value, max) => Math.min(max, Math.max(-max, value)) || 0;
    return {x: clamp(offset.x, frame.maxX), y: clamp(offset.y, frame.maxY)};
}

/** Transformación para dibujar la foto en el lienzo de salida (`OUTPUT_SIZE` px). */
export function outputTransform({width, height, rotation, zoom, view, offset}) {
    const frame = cropFrame({width, height, rotation, zoom, view});
    const safe = clampOffset(offset, frame);
    const ratio = OUTPUT_SIZE / view;
    return {
        translateX: OUTPUT_SIZE / 2 + safe.x * ratio,
        translateY: OUTPUT_SIZE / 2 + safe.y * ratio,
        rotate: (rotation * Math.PI) / 180,
        scale: frame.scale * ratio,
        drawX: -width / 2,
        drawY: -height / 2,
    };
}

/** Bytes de un data URL base64, sin decodificarlo. */
export function dataUrlBytes(dataUrl) {
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    return Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
}
