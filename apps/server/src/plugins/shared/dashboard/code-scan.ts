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

/**
 * Decodificador ZXing reutilizable para cuadros sucesivos; devuelve `undefined` si el cuadro no tiene código.
 * Usa los lectores de QR y de códigos 1D directamente: `MultiFormatReader` escribe un aviso en consola por
 * cada cuadro sin código.
 */
export async function createLuminanceDecoder(kinds: readonly ScanKind[]) {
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
    return (gray: Uint8ClampedArray, width: number, height: number): string | undefined => {
        const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(gray, width, height)));
        for (const reader of readers) {
            try {
                return reader.decode(bitmap, hints).getText();
            } catch {
                // Sin código en este cuadro para este lector.
            } finally {
                reader.reset();
            }
        }
        return undefined;
    };
}
