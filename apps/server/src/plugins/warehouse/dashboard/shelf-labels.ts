import bwipjs from 'bwip-js';
import QRCode from 'qrcode';
import { shelfBarcode } from '../../shared/box-barcode';
import { layoutSummary } from '../shelf-layout';

/** ECOMM-205: la etiqueta dice también los niveles y columnas, que se eligen en pantalla al ubicar. */
export type ShelfLabel = { id: string; code: string; description: string; scanCode: string; levels?: number; columnsPerLevel?: number[] };

const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

/** ECOMM-207: código de barras de la percha (`SBP`), con su texto debajo. */
function shelfBarcodeImage(id: string) {
    const svg = bwipjs.toSVG({ bcid: 'code128', text: shelfBarcode(id), scale: 3, height: 10, includetext: true, textsize: 9, paddingwidth: 10, backgroundcolor: 'FFFFFF' })
        .replace(/^<svg viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/, '<svg width="$1" height="$2" viewBox="0 0 $1 $2"');
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * ECOMM-200: hoja de etiquetas de percha. Cada etiqueta lleva el QR de la percha (`SBS1:`, opaco y fijo) y su código
 * visible en grande. ECOMM-207: también un código de barras corto (`SBP`) para una pistola 1D. Se lee con la cámara,
 * con un lector USB o Bluetooth, o se teclea el código. Se abre en una pestaña y se imprime con el diálogo del
 * navegador. Devuelve `false` si el navegador bloqueó la pestaña.
 */
export async function printShelfLabels(shelves: ShelfLabel[]) {
    const tab = window.open('', '_blank');
    if (!tab) return false;
    const labels = await Promise.all(shelves.map(async shelf => ({ ...shelf, qr: await QRCode.toDataURL(shelf.scanCode, { errorCorrectionLevel: 'M', margin: 1, width: 360 }), barcode: shelfBarcodeImage(shelf.id) })));
    tab.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Etiquetas de perchas</title><style>
        @page { size: A4; margin: 10mm; }
        body { margin: 0; font-family: system-ui, sans-serif; color: #000; }
        .sheet { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6mm; }
        .label { border: 0.3mm dashed #666; padding: 4mm; display: grid; grid-template-columns: 34mm 1fr; gap: 4mm; align-items: center; break-inside: avoid; }
        .label img { width: 34mm; height: 34mm; }
        .code { font-size: 22pt; font-weight: 700; letter-spacing: 0.02em; overflow-wrap: anywhere; }
        .description { font-size: 10pt; margin-top: 2mm; overflow-wrap: anywhere; }
        .hint { font-size: 7pt; margin-top: 2mm; color: #333; }
        .barcode { display: block; width: 100%; max-width: 60mm; height: 12mm; margin-top: 2mm; object-fit: contain; object-position: left; }
    </style></head><body><div class="sheet">${labels.map(label => `<div class="label"><img src="${label.qr}" alt="QR de la percha ${escape(label.code)}"><div><div class="code">${escape(label.code)}</div>${label.description ? `<div class="description">${escape(label.description)}</div>` : ''}${label.levels ? `<div class="description">${escape(layoutSummary({ levels: label.levels, columnsPerLevel: label.columnsPerLevel ?? [] }))}</div>` : ''}<img class="barcode" src="${label.barcode}" alt="Código de barras de la percha ${escape(label.code)}"><div class="hint">Percha. Escanea el QR o el código de barras, o teclea el código; el nivel y la columna se eligen en pantalla.</div></div></div>`).join('')}</div></body></html>`);
    tab.document.close();
    const images = Array.from(tab.document.images);
    await Promise.all(images.map(image => image.complete ? undefined : new Promise(resolve => { image.onload = image.onerror = resolve; })));
    tab.focus();
    tab.print();
    return true;
}
