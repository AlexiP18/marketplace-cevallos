/**
 * Lectura de códigos desde la cámara (navegador). Sin dependencias del backend: decodifica en el
 * dispositivo con `BarcodeDetector` cuando existe o con ZXing (Safari/iPhone y navegadores sin la API).
 */
export type ScanKind = 'qr' | 'barcode';

/** Formatos de las etiquetas del sistema: QR individual `SBX1:<uuid>` y Code 128 con el SKU. */
const detectorFormats: Record<ScanKind, string[]> = {
    qr: ['qr_code'],
    barcode: ['code_128', 'ean_13', 'ean_8', 'upc_a', 'code_39'],
};

export function formatsFor(kinds: readonly ScanKind[]) {
    return [...new Set(kinds.flatMap(kind => detectorFormats[kind]))];
}

export type ScannedCode = { kind: 'label-qr'; value: string } | { kind: 'sku'; value: string };

/** Distingue el QR individual de alistamiento del código de barras con el SKU de la variante. */
export function normalizeScannedCode(raw: string): ScannedCode | null {
    const value = raw.trim();
    if (!value || value.length > 200) return null;
    if (/^sbx1:/i.test(value)) return { kind: 'label-qr', value: `SBX1:${value.slice(5).toLowerCase()}` };
    return { kind: 'sku', value: value.toUpperCase() };
}

/** Escala de grises (luminancia) de un cuadro RGBA, como la espera ZXing. */
export function toLuminance(rgba: Uint8ClampedArray, width: number, height: number) {
    const gray = new Uint8ClampedArray(width * height);
    for (let pixel = 0, offset = 0; pixel < gray.length; pixel++, offset += 4) {
        gray[pixel] = (rgba[offset] * 299 + rgba[offset + 1] * 587 + rgba[offset + 2] * 114) / 1000;
    }
    return gray;
}

/** Punto en coordenadas de una imagen (px). */
export type ScanPoint = { x: number; y: number };
export type LocatedCode = { text: string; points: ScanPoint[] };

/**
 * Decodificador ZXing reutilizable para cuadros sucesivos; devuelve `undefined` si el cuadro no tiene código.
 * Usa los lectores de QR y de códigos 1D directamente: `MultiFormatReader` escribe un aviso en consola por
 * cada cuadro sin código.
 */
export async function createLuminanceDecoder(kinds: readonly ScanKind[]) {
    const locate = await createLocatingDecoder(kinds);
    return (gray: Uint8ClampedArray, width: number, height: number): string | undefined => locate(gray, width, height)?.text;
}

/** ECOMM-145: como `createLuminanceDecoder`, pero también devuelve dónde está el código (para dibujar el recuadro). */
export async function createLocatingDecoder(kinds: readonly ScanKind[]) {
    const loaded = await import('@zxing/library');
    // Vite expone las exportaciones con nombre; la importación dinámica de CommonJS en Node, bajo `default`.
    const zxing = ('BarcodeFormat' in loaded ? loaded : (loaded as unknown as { default: typeof loaded }).default);
    const { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatOneDReader, QRCodeReader, RGBLuminanceSource } = zxing;
    const oneD = formatsFor(kinds.filter(kind => kind === 'barcode')).map(format => ({
        code_128: BarcodeFormat.CODE_128, ean_13: BarcodeFormat.EAN_13, ean_8: BarcodeFormat.EAN_8, upc_a: BarcodeFormat.UPC_A, code_39: BarcodeFormat.CODE_39,
    } as Record<string, number>)[format]);
    const hints = new Map<number, unknown>([[DecodeHintType.TRY_HARDER, true], [DecodeHintType.POSSIBLE_FORMATS, oneD]]) as never;
    const readers = [
        ...(kinds.includes('qr') ? [new QRCodeReader()] : []),
        ...(oneD.length ? [new MultiFormatOneDReader(hints)] : []),
    ];
    return (gray: Uint8ClampedArray, width: number, height: number): LocatedCode | undefined => {
        const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(gray, width, height)));
        for (const reader of readers) {
            try {
                const result = reader.decode(bitmap, hints);
                return { text: result.getText(), points: (result.getResultPoints() ?? []).filter(Boolean).map(point => ({ x: point.getX(), y: point.getY() })) };
            } catch {
                // Sin código en este cuadro para este lector.
            } finally {
                reader.reset();
            }
        }
        return undefined;
    };
}

/**
 * ECOMM-145: recuadro del código detectado, en px del elemento de video mostrado. `points` está en px de la imagen
 * analizada (`frame`), que puede ser más chica que el video; el video se muestra con `object-contain` en `display`.
 * Los puntos de ZXing son los centros de los patrones del QR: el recuadro se agranda para cubrir el código entero.
 */
export function detectionBox(points: ScanPoint[], frame: { width: number; height: number }, video: { width: number; height: number }, display: { width: number; height: number }, padding = 0.18) {
    if (!points.length || !frame.width || !frame.height || !video.width || !video.height || !display.width || !display.height) return null;
    const xs = points.map(point => point.x * video.width / frame.width);
    const ys = points.map(point => point.y * video.height / frame.height);
    let left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    const grow = Math.max(right - left, bottom - top) * padding + 6;
    left -= grow; right += grow; top -= grow; bottom += grow;
    const scale = Math.min(display.width / video.width, display.height / video.height);
    const offsetX = (display.width - video.width * scale) / 2;
    const offsetY = (display.height - video.height * scale) / 2;
    const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
    const x = clamp(offsetX + left * scale, display.width), y = clamp(offsetY + top * scale, display.height);
    return { x, y, width: clamp(offsetX + right * scale, display.width) - x, height: clamp(offsetY + bottom * scale, display.height) - y };
}
