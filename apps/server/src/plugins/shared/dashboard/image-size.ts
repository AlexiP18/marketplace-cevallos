/**
 * ECOMM-219: tamaño de una imagen dentro de la descripción. Módulo puro. La descripción de la tienda mide hasta 640 px de
 * ancho en computador; una imagen más ancha se vería igual, así que ese es el tope de los tamaños proporcionales.
 */
export type ImageSize = { width: number; height: number };
export type SizeMode = 'preset' | 'slider' | 'exact';

export const DESCRIPTION_WIDTH = 640;
export const MIN_IMAGE_SIZE = 40;
export const MAX_IMAGE_SIZE = 2000;

export const SIZE_PRESETS = [
    { id: 'small', label: 'Pequeña', share: 0.25 },
    { id: 'medium', label: 'Mediana', share: 0.5 },
    { id: 'large', label: 'Grande', share: 1 },
] as const;
export type PresetId = typeof SIZE_PRESETS[number]['id'];

/** Ancho máximo sin ampliar la foto más allá de su tamaño real. */
export const maxWidth = (natural: ImageSize) => Math.max(MIN_IMAGE_SIZE, Math.min(natural.width, DESCRIPTION_WIDTH));
export const heightFor = (natural: ImageSize, width: number) => Math.max(1, Math.round(width * natural.height / natural.width));
export const widthFor = (natural: ImageSize, height: number) => Math.max(1, Math.round(height * natural.width / natural.height));

export function presetSize(natural: ImageSize, id: PresetId): ImageSize {
    const width = Math.max(MIN_IMAGE_SIZE, Math.round(maxWidth(natural) * SIZE_PRESETS.find(preset => preset.id === id)!.share));
    return { width, height: heightFor(natural, width) };
}

/** Tamaño listo que coincide con esas medidas, si lo hay. */
export const presetOf = (natural: ImageSize, size: ImageSize) =>
    SIZE_PRESETS.find(({ id }) => { const preset = presetSize(natural, id); return preset.width === size.width && preset.height === size.height; })?.id;

/** Con qué control se eligieron las medidas guardadas, para abrir el modal donde quedó. */
export function modeOf(natural: ImageSize, size: ImageSize): SizeMode {
    if (presetOf(natural, size)) return 'preset';
    return size.width <= maxWidth(natural) && Math.abs(heightFor(natural, size.width) - size.height) <= 1 ? 'slider' : 'exact';
}

/** Texto de una medida a píxeles; `null` si no es un entero de 40 a 2000. */
export function parseSize(text: string): number | null {
    if (!/^\d{1,4}$/.test(text.trim())) return null;
    const size = Number(text);
    return size >= MIN_IMAGE_SIZE && size <= MAX_IMAGE_SIZE ? size : null;
}
