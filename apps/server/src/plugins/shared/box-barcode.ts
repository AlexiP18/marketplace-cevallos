/**
 * ECOMM-207: códigos de barras cortos de la caja (`SBC`) y de la percha (`SBP`), con un dígito de control (Luhn) al
 * final. Identifican lo mismo que el QR (`SBX1:` y `SBS1:`), pero los lee una pistola 1D. Solo llevan letras y cifras,
 * que un lector configurado en inglés escribe igual con el teclado latinoamericano (ECOMM-202). La ubicación y el
 * estado no van en el código: se guardan en el sistema.
 *
 * - Caja: `SBC` + 11 cifras al azar + control, guardado en `label_code.barcode`. Como el QR (RNF-06), no sale de una
 *   clave interna: no se puede deducir el de otra caja.
 * - Percha: `SBP` + id de 9 cifras + control. La percha ya se puede teclear por su código visible, así que su id no
 *   abre nada nuevo.
 *
 * No usa nada del servidor: la comparten el dashboard y los servicios.
 */
export const BOX_BARCODE_PREFIX = 'SBC';
export const SHELF_BARCODE_PREFIX = 'SBP';
const BOX = /^SBC(\d{11})(\d)$/;
const SHELF = /^SBP(\d{9})(\d)$/;

function checkDigit(payload: string) {
    let sum = 0;
    for (let index = 0; index < payload.length; index++) {
        let digit = Number(payload[payload.length - 1 - index]);
        if (index % 2 === 0) { digit *= 2; if (digit > 9) digit -= 9; }
        sum += digit;
    }
    return String((10 - sum % 10) % 10);
}

/** Código de barras de una caja a partir de sus 11 cifras (el servidor las elige al azar). */
export function boxBarcodeFrom(digits: string) {
    if (!/^\d{11}$/.test(digits)) throw new Error('El código de barras de la caja lleva 11 cifras.');
    return `${BOX_BARCODE_PREFIX}${digits}${checkDigit(digits)}`;
}

/** Código de barras de la percha. */
export function shelfBarcode(shelfId: number | string) {
    const value = Number(shelfId);
    if (!Number.isInteger(value) || value < 0 || value > 999_999_999) throw new Error(`El id ${shelfId} no cabe en un código de barras corto.`);
    const payload = String(value).padStart(9, '0');
    return `${SHELF_BARCODE_PREFIX}${payload}${checkDigit(payload)}`;
}

/** Ejemplo para el lienzo y la vista previa: tiene el largo de uno real y el servidor nunca lo emite. */
export const BOX_BARCODE_PREVIEW = boxBarcodeFrom('00000000000');

export type ParsedBarcode = { kind: 'box'; code: string } | { kind: 'shelf'; id: number } | { kind: 'damaged' } | null;

/**
 * Lee un código corto. `null` si no tiene el formato; `damaged` si lo tiene pero el dígito de control no coincide
 * (mal tecleado o mal leído).
 */
export function parseShortBarcode(value: string): ParsedBarcode {
    const raw = value.trim().toUpperCase();
    const box = BOX.exec(raw);
    if (box) return checkDigit(box[1]) === box[2] ? { kind: 'box', code: raw } : { kind: 'damaged' };
    const shelf = SHELF.exec(raw);
    if (shelf) return checkDigit(shelf[1]) === shelf[2] ? { kind: 'shelf', id: Number(shelf[1]) } : { kind: 'damaged' };
    return null;
}

/** El texto leído identifica una caja: su QR (`SBX1:`) o su código de barras corto. */
export function isBoxScan(value: string) {
    const raw = value.trim();
    return /^sbx1:/i.test(raw) || /^SBC\d{12}$/i.test(raw);
}
