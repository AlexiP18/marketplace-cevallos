export const QR_PREVIEW = 'VISTA-PREVIA-NO-VALIDA-PARA-ALISTAMIENTO';
export const QR_OPTIONS = { bcid: 'qrcode', scale: 3, eclevel: 'M', paddingwidth: 4, paddingheight: 4, backgroundcolor: 'FFFFFF' };

/**
 * Code 128. ECOMM-207: con `caption`, el texto va debajo de las barras (el SKU bajo el código de la caja). Su tamaño se
 * achica con el largo para no pasar del ancho de las barras de un código de caja (unos 400 px a escala 3).
 */
export function code128Options(value: string, caption?: string) {
    const base = { bcid: 'code128', text: value.trim(), scale: 3, height: 12, paddingwidth: 10, backgroundcolor: 'FFFFFF' };
    const text = caption?.trim();
    if (!text) return { ...base, includetext: false };
    return { ...base, includetext: true, alttext: text, textsize: Math.max(3, Math.min(9, Math.floor(400 / (text.length * 1.86) * 10) / 10)) };
}
