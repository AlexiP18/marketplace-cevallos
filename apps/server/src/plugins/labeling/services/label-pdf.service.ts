import { Inject, Injectable } from '@nestjs/common';
import { Asset, ConfigService, ForbiddenError, Permission, ProductVariantService, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { createWriteStream } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { finished } from 'node:stream/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import bwipjs from 'bwip-js';
import sharp from 'sharp';
import { SellerProfile } from '../../multivendor/entities/seller-profile.entity';
import { LABELING_OPTIONS, LabelingOptions } from '../labeling.options';
import { LabelCodeService } from './label-code.service';
import { labelFields, labelSheetMetrics, renderLabelBase, LabelVariant } from '../shared/label-renderer';
import { isLabelField, missingRequiredField, validLabelLink } from '../shared/label-fields';
import { barcodeSheetError } from '../shared/barcode-size';
import { MAX_REPRINT_BATCHES } from '../shared/receipt-reprint';
import { ALREADY_PRINTED, type LabelPrintPlan } from './label-code.service';
import { labelBusiness } from './label-business';
import { code128Options, QR_OPTIONS } from '../shared/label-symbols';

/**
 * `ProductVariantService.findOne` traduce la variante y su producto, pero no sus opciones: sin esto la talla,
 * la capellada y la suela quedan vacías en el PDF generado en el Worker.
 */
export function translatedOptions<T extends { name?: string; translations?: Array<{ languageCode: string; name: string }> }>(options: T[] | undefined, languageCode: string) {
    return (options ?? []).map(option => ({
        ...option,
        name: option.translations?.find(translation => translation.languageCode === languageCode)?.name ?? option.name ?? option.translations?.[0]?.name ?? '',
    }));
}

/**
 * ECOMM-205: etiquetas que salen de cada ingreso de una variante, en el orden en que se llenan. La última de un pedido
 * impar de dos por par no se cuenta dos veces. ECOMM-223: se registran al descargar o imprimir.
 */
export function labelsPerBatch(quantity: number, perPair: number, chunks: Array<[string, number]>): Array<[string, number]> {
    let left = quantity;
    return chunks.map(([batch, pairs]) => { const own = Math.min(pairs * perPair, left); left -= own; return [batch, own] as [string, number]; }).filter(([, labels]) => labels > 0);
}

/** ECOMM-208: Etiquetas solo imprime cajas registradas en Bodega. */
export const NEW_CODES_DISABLED = 'Las etiquetas se imprimen para cajas registradas en Bodega. Registra el ingreso en Gestionar variantes o en Recepción y perchas, y luego imprime sus etiquetas.';

@Injectable()
export class LabelPdfService {
    constructor(private connection: TransactionalConnection, private variants: ProductVariantService, private labelCodes: LabelCodeService, private config: ConfigService, @Inject(LABELING_OPTIONS) private options: LabelingOptions) {}
    async validate(ctx: RequestContext, input: any) {
        if (!ctx.userHasAllPermissions([Permission.ReadCatalog]) || ctx.userHasAllPermissions([Permission.SuperAdmin])) throw new ForbiddenError();
        if (!input?.draft || typeof input.draft.design !== 'string' || input.draft.design.length > 1_000_000 || ![input.draft.widthMm, input.draft.heightMm].every(value => Number.isFinite(value) && value > 0 && value <= 500)) throw new UserInputError('El diseño de la etiqueta no es válido.');
        const design = JSON.parse(input.draft.design);
        if (!Array.isArray(design.objects) || design.objects.length > 100) throw new UserInputError('El diseño admite hasta 100 áreas.');
        const inspectImages = (value: any) => {
            if (!value || typeof value !== 'object') return;
            for (const [key, child] of Object.entries(value)) {
                if (['src', 'source', 'image'].includes(key) && typeof child === 'string' && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(child)) throw new UserInputError('La plantilla no puede cargar imágenes externas.');
                inspectImages(child);
            }
        };
        inspectImages(design);
        for (const object of design.objects) {
            // ECOMM-142: el QR de un enlace solo con https; una variable desconocida no se acepta.
            if (object.data?.field !== undefined && !isLabelField(object.data.field)) throw new UserInputError('La plantilla usa una variable desconocida.');
            if (object.data?.field === 'qrLink' && !validLabelLink(object.data.link)) throw new UserInputError('El QR de un enlace necesita una dirección https de hasta 300 caracteres.');
            const image = object.data?.image || object.src;
            if (image && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) throw new UserInputError('Las imágenes fijas deben ser PNG, JPG o WebP incorporados en la plantilla.');
            if (object.type === 'image' && object.src && !object.data?.image) throw new UserInputError('Vuelve a incorporar la imagen fija en su área.');
        }
        // ECOMM-205: una plantilla sin el QR de alistamiento o sin el código de barras no imprime hasta que se agreguen.
        const missing = missingRequiredField(design.objects);
        if (missing) throw new UserInputError(missing);
        labelSheetMetrics(input.draft, input.layout);
        // ECOMM-208: un código de barras más chico de lo que lee una pistola 1D no se imprime. ECOMM-217: se mide en la hoja
        // elegida, porque las medidas de la plantilla son relativas.
        const small = barcodeSheetError(design, input.draft, input.layout);
        if (small) throw new UserInputError(small);
        // ECOMM-223: imprimir de nuevo lo ya impreso es una reimpresión, solo del administrador, y queda registrada.
        if (input.reprint != null && typeof input.reprint !== 'boolean') throw new UserInputError('La impresión no es válida.');
        if (input.reprint === true && !ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new UserInputError('Solo el administrador puede reimprimir etiquetas.');
        if (!Array.isArray(input.items) || !input.items.length || input.items.length > 1000 || input.items.some((item: any) => !Number.isInteger(item.quantity) || item.quantity < 0 || ![1, 2].includes(item.copiesPerPair ?? 1))) throw new UserInputError('Las cantidades de etiquetas no son válidas.');
        const total = input.items.reduce((sum: number, item: any) => sum + item.quantity, 0);
        if (!total || total > 1000) throw new UserInputError('Selecciona de 1 a 1000 etiquetas.');
        // ECOMM-210: solo las variantes con etiquetas; el resto no entra al PDF y consultarlas todas demoraba el inicio.
        for (const item of input.items) if (item.quantity > 0 && !await this.variants.findOne(ctx, item.variantId)) throw new ForbiddenError();
        return this.batchFor(ctx, input);
    }

    /**
     * ECOMM-200: lote de códigos del PDF. Sin `reprintBatch` es un lote nuevo. Con él (el lote de un ingreso de bodega) se
     * imprimen los mismos QR ya emitidos: la variante debe ser la del lote y no se pueden pedir más pares de los que tiene,
     * para que la impresión nunca cree códigos sin par.
     */
    private async batchFor(ctx: RequestContext, input: any) {
        if (input.pairPrint != null) return this.pairPrint(ctx, input);
        if (input.reprintBatches != null) return this.receiptBatches(ctx, input);
        // ECOMM-208: Etiquetas ya no emite códigos nuevos: los códigos nacen al registrar un ingreso en Bodega.
        if (input.reprintBatch == null) throw new UserInputError(NEW_CODES_DISABLED);
        if (typeof input.reprintBatch !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(input.reprintBatch)) throw new UserInputError('El lote de etiquetas no es válido.');
        const batch = await this.labelCodes.batchSummary(ctx, input.reprintBatch, input.onlyReception === true, input.reprint === true);
        if (!batch) throw new UserInputError('El lote de etiquetas no existe en este almacén.');
        if (!batch.count && input.reprint !== true) throw new UserInputError(ALREADY_PRINTED);
        // El dashboard envía todas las variantes del producto; solo cuentan las que llevan etiquetas.
        const items = input.items.filter((item: any) => item.quantity > 0);
        const pairs = items.reduce((sum: number, item: any) => sum + Math.ceil(item.quantity / (item.copiesPerPair === 2 ? 2 : 1)), 0);
        if (items.some((item: any) => String(item.variantId) !== batch.variantId) || pairs > batch.count) throw new UserInputError(`Este ingreso tiene ${batch.count} pares: pide como máximo una etiqueta por par (o dos si imprimes dos por par).`);
        // ECOMM-223: la impresión se registra al descargar o imprimir el PDF, no al pedir la vista previa.
        return input.reprintBatch as string;
    }
    /**
     * ECOMM-208: un PDF con los códigos de las cajas de Bodega de cada variante (las que están en el almacén). Cada
     * variante no puede pedir más cajas de las que tiene; con `onlyUnprinted`, más de las que nunca se imprimieron.
     * El lote del trabajo no emite códigos.
     */
    private async pairPrint(ctx: RequestContext, input: any) {
        if (typeof input.pairPrint !== 'object' || typeof input.pairPrint.onlyUnprinted !== 'boolean') throw new UserInputError('La impresión de cajas de Bodega no es válida.');
        if (!input.pairPrint.onlyUnprinted && input.reprint !== true) throw new UserInputError(ALREADY_PRINTED);
        const items = input.items.filter((item: any) => item.quantity > 0);
        for (const item of items) {
            const pairs = Math.ceil(item.quantity / (item.copiesPerPair === 2 ? 2 : 1));
            if (!/^\d+$/.test(String(item.variantId))) throw new UserInputError('La variante no es válida.');
            const available = await this.labelCodes.pairCount(ctx, item.variantId, input.pairPrint.onlyUnprinted);
            if (pairs > available) throw new UserInputError(available
                ? `Una variante tiene ${available} ${available === 1 ? 'caja' : 'cajas'}${input.pairPrint.onlyUnprinted ? ' sin imprimir' : ''} en Bodega: pide como máximo una etiqueta por caja (o dos si imprimes dos por caja).`
                : `Una variante no tiene cajas${input.pairPrint.onlyUnprinted ? ' sin imprimir' : ''} en Bodega. Registra su ingreso antes de imprimir.`);
        }
        return randomUUID();
    }

    /**
     * ECOMM-205: un PDF con los QR ya emitidos de varios ingresos (como los de la tabla de combinaciones). Cada variante
     * con etiquetas debe tener su ingreso y no puede pedir más pares de los que tiene. ECOMM-212: una variante puede tener
     * varios ingresos; se llenan en orden. Con `onlyReception`, solo las cajas sin percha. Cada ingreso deja su registro de impresión. El lote del trabajo no emite códigos.
     */
    private async receiptBatches(ctx: RequestContext, input: any) {
        const entries = input.reprintBatches;
        if (!Array.isArray(entries) || !entries.length || entries.length > MAX_REPRINT_BATCHES
            || new Set(entries.map((entry: any) => entry?.batch)).size !== entries.length
            || entries.some((entry: any) => typeof entry?.batch !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(entry.batch))) throw new UserInputError('Los lotes de etiquetas no son válidos.');
        const items = input.items.filter((item: any) => item.quantity > 0);
        for (const item of items) {
            const own: string[] = entries.filter((entry: any) => String(entry.variantId) === String(item.variantId)).map((entry: any) => entry.batch);
            const perPair = item.copiesPerPair === 2 ? 2 : 1;
            const pairs = Math.ceil(item.quantity / perPair);
            let available = 0;
            for (const batchId of own) {
                const batch = await this.labelCodes.batchSummary(ctx, batchId, input.onlyReception === true, input.reprint === true);
                if (!batch || batch.variantId !== String(item.variantId)) throw new UserInputError('Una de las variantes no tiene un ingreso con etiquetas en este almacén.');
                available += batch.count;
            }
            if (!own.length) throw new UserInputError('Una de las variantes no tiene un ingreso con etiquetas en este almacén.');
            if (!available && input.reprint !== true) throw new UserInputError(ALREADY_PRINTED);
            if (pairs > available) throw new UserInputError(`${own.length === 1 ? 'Un ingreso tiene' : 'Los ingresos de una variante tienen'} ${available} pares: pide como máximo una etiqueta por par (o dos si imprimes dos por par).`);
        }
        return randomUUID();
    }

    /**
     * Foto o logo para la etiqueta. ECOMM-142: se reduce a 800 px (la etiqueta se dibuja a 12 px por mm) y se guarda en
     * caché durante el trabajo: las variantes de un producto comparten foto y todas comparten el logo.
     */
    private async image(asset: Asset | null | undefined, cache: Map<string, Promise<{ preview: string } | null>>, kind: 'photo' | 'logo') {
        if (!asset) return null;
        // ECOMM-102: se lee del almacenamiento de imágenes configurado (disco o Cloudinary), no de una carpeta local.
        if (!/\.(png|jpe?g|webp)$/i.test(asset.preview) || asset.preview.split(/[\\/]/).includes('..')) return null;
        const key = `${kind}:${asset.preview}`;
        if (!cache.has(key)) cache.set(key, (async () => {
            const data = await this.config.assetOptions.assetStorageStrategy.readFileToBuffer(asset.preview);
            if (data.byteLength > 5_000_000) throw new Error('La imagen supera 5 MB.');
            const resized = sharp(data, { limitInputPixels: 20000000 }).rotate().resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true });
            // Las fotos van en JPEG (mucho más livianas); los logos en PNG para conservar la transparencia.
            const value = kind === 'photo' ? await resized.flatten({ background: '#ffffff' }).jpeg({ quality: 85 }).toBuffer() : await resized.png().toBuffer();
            return { preview: `data:image/${kind === 'photo' ? 'jpeg' : 'png'};base64,${value.toString('base64')}` };
        })());
        return cache.get(key)!;
    }

    /**
     * Genera el PDF de etiquetas. ECOMM-142: la etiqueta de cada variante se dibuja una sola vez; solo el QR de alistamiento
     * cambia entre pares y se pone encima. ECOMM-207: el código de barras también es de cada caja (`SBC`, con el SKU
     * debajo) y se pone encima igual que el QR. Las imágenes repetidas se incrustan una vez en el PDF y `onProgress` informa el
     * avance (0–100) para la barra de la vista previa.
     */
    async build(ctx: RequestContext, input: any, onProgress?: (percent: number) => unknown) {
        const metrics = labelSheetMetrics(input.draft, input.layout);
        const mm = (value: number) => value * 72 / 25.4;
        const name = `etiquetas-${randomUUID()}.pdf`;
        const target = path.join(this.options.privateFiles, name);
        const doc = new PDFDocument({ size: [mm(metrics.pageWidthMm), mm(metrics.pageHeightMm)], margin: 0 });
        const output = createWriteStream(target, { mode: 0o600 });
        // Los errores de escritura se recogen desde que se abre el archivo: sin oyente, un 'error'
        // emitido a mitad de la generación terminaría el Worker en lugar de fallar solo este trabajo.
        let writeError: Error | undefined;
        output.once('error', error => { writeError = error; });
        const written = finished(output);
        written.catch(() => {});
        const assertWritable = () => { if (writeError) throw writeError; };
        doc.pipe(output);
        // pdfkit reutiliza una imagen abierta con `openImage` (se incrusta una sola vez); sus tipos no lo declaran.
        const openImage = (data: Buffer) => (doc as unknown as { openImage(src: Buffer): Buffer & { width: number; height: number } }).openImage(data);
        let index = 0;
        let pairIndex = 0;
        const total = input.items.reduce((sum: number, item: any) => sum + item.quantity, 0);
        let reported = -1;
        const progress = async (done: number) => {
            const percent = Math.min(99, Math.floor(done / Math.max(1, total) * 100));
            if (percent >= reported + 5) { reported = percent; await onProgress?.(percent); }
        };
        try {
            await onProgress?.(0);
            const design = JSON.parse(input.draft.design);
            const cutMarks = design.cutMarks === true;
            const normalizeImages = async (value: any) => {
                if (!value || typeof value !== 'object') return;
                for (const [key, child] of Object.entries(value)) {
                    if (['image', 'src'].includes(key) && typeof child === 'string' && child.startsWith('data:image/webp;base64,')) value[key] = `data:image/png;base64,${(await sharp(Buffer.from(child.split(',')[1], 'base64'), { limitInputPixels: 20000000 }).png().toBuffer()).toString('base64')}`;
                    else await normalizeImages(child);
                }
            };
            await normalizeImages(design);
            const draft = { ...input.draft, design: JSON.stringify(design) };
            const seller = await this.connection.getRepository(ctx, SellerProfile).findOne({ where: { channel: { id: ctx.channelId } }, relations: ['logo'] });
            const images = new Map<string, Promise<{ preview: string } | null>>();
            const logo = await this.image(seller?.logo, images, 'logo');
            const business = seller ? labelBusiness(seller, this.options.storefrontUrl) : null;
            // La etiqueta se dibuja a 4 px por unidad del diseño y se estira a la celda de la hoja.
            const toMmX = metrics.labelWidthMm / (input.draft.widthMm * 4);
            const toMmY = metrics.labelHeightMm / (input.draft.heightMm * 4);
            const capacity = input.layout.columns * input.layout.rows;
            // ECOMM-205: con ingresos, cada variante imprime los QR de los suyos desde el primero (ECOMM-212: de uno o varios).
            const receipts: Array<{ variantId: string; batch: string }> = input.reprintBatches ?? (input.reprintBatch ? input.items.map((item: any) => ({ variantId: item.variantId, batch: input.reprintBatch })) : []);
            // ECOMM-208: códigos que salen en este PDF. ECOMM-223: se anotan como impresos al descargarlo o imprimirlo.
            const reprint = input.reprint === true;
            const printedCodes: number[] = [];
            const printedBatches = new Set<string>();
            const prints = new Map<string, number>();
            for (const item of input.items) {
                if (!item.quantity) continue;
                const raw = await this.variants.findOne(ctx, item.variantId, ['product', 'product.featuredAsset', 'featuredAsset', 'options.group', 'options.translations']);
                if (!raw) throw new Error('La variante ya no pertenece al almacén.');
                const variant = { ...raw, options: translatedOptions(raw.options, ctx.languageCode), product: { ...raw.product, featuredAsset: await this.image(raw.product.featuredAsset, images, 'photo') }, featuredAsset: await this.image(raw.featuredAsset, images, 'photo'), businessLogo: { status: seller?.logo ? 'AVAILABLE' : 'MISSING', logo, candidates: [], business } } as unknown as LabelVariant;
                const sku = labelFields(variant).sku;
                const base = await renderLabelBase(draft, variant, { widthMm: metrics.labelWidthMm, heightMm: metrics.labelHeightMm });
                const baseImage = openImage(Buffer.from(base.image.split(',')[1], 'base64'));
                const perPair = item.copiesPerPair === 2 ? 2 : 1;
                const receiptBatches = receipts.filter(entry => String(entry.variantId) === String(item.variantId)).map(entry => entry.batch);
                const pairs = Math.ceil(item.quantity / perPair);
                let labels: Array<{ code: string; barcode: string }>;
                if (input.pairPrint) {
                    // ECOMM-208: las cajas de Bodega de la variante, primero las que nunca se imprimieron.
                    const own = await this.labelCodes.pairLabels(ctx, variant.id, input.pairPrint.onlyUnprinted === true, pairs);
                    if (own.length < pairs) throw new UserInputError('Cambiaron las cajas de Bodega mientras se generaba el PDF. Vuelve a pedir la vista previa.');
                    printedCodes.push(...own.map(label => label.id));
                    labels = own;
                } else if (receiptBatches.length) {
                    labels = [];
                    const chunks: Array<[string, number]> = [];
                    const count = (batch: string, used: number) => { chunks.push([batch, used]); };
                    for (const batch of receiptBatches) {
                        const missing = pairs - labels.length;
                        if (missing <= 0) break;
                        const own = await this.labelCodes.receiptLabels(ctx, batch, input.onlyReception === true, missing, reprint);
                        if (own) { labels.push(...own); printedCodes.push(...own.map(label => label.id)); count(batch, own.length); continue; }
                        // Un lote que no es de un ingreso (el de un reemplazo de QR): sus códigos ya emitidos.
                        const summary = await this.labelCodes.batchSummary(ctx, batch, false, reprint);
                        const issued = await this.labelCodes.issueLabels(ctx, variant.id, batch, 0, Math.min(missing, summary?.count ?? 0));
                        labels.push(...issued);
                        if (issued.length) { printedBatches.add(batch); count(batch, issued.length); }
                    }
                    if (labels.length < pairs) throw new UserInputError('Cambiaron las cajas del ingreso mientras se generaba el PDF. Vuelve a abrir las etiquetas desde Bodega.');
                    for (const [batch, own] of labelsPerBatch(item.quantity, perPair, chunks)) prints.set(batch, (prints.get(batch) ?? 0) + own);
                } else {
                    labels = await this.labelCodes.issueLabels(ctx, variant.id, input.batchCode, pairIndex, pairs);
                    pairIndex += labels.length;
                }
                let qrImage: Buffer | null = null;
                // Una imagen por área: cada una tiene su proporción.
                let barcodeImages: Array<{ width: number; height: number }> = [];
                for (let copy = 0; copy < item.quantity; copy++) {
                    if (copy % perPair === 0) {
                        const label = labels[copy / perPair | 0];
                        if (base.qr.length) qrImage = openImage(await bwipjs.toBuffer({ ...QR_OPTIONS, text: label.code }));
                        barcodeImages = await Promise.all(base.barcode.map(async place => openImage(await bwipjs.toBuffer(code128Options(label.barcode, sku, place.aspect)))));
                    }
                    if (index && index % capacity === 0) doc.addPage();
                    const position = index % capacity;
                    const x = input.layout.marginLeftMm + position % input.layout.columns * metrics.labelWidthMm;
                    const y = input.layout.marginTopMm + Math.floor(position / input.layout.columns) * metrics.labelHeightMm;
                    doc.image(baseImage, mm(x), mm(y), { width: mm(metrics.labelWidthMm), height: mm(metrics.labelHeightMm) });
                    if (qrImage) for (const place of base.qr) doc.image(qrImage, mm(x + place.left * toMmX), mm(y + place.top * toMmY), { width: mm(place.size * toMmX), height: mm(place.size * toMmY) });
                    for (const [area, place] of base.barcode.entries()) {
                        // Se gira alrededor de su centro, igual que en el lienzo, y conserva su proporción aunque la celda no
                        // tenga la de la plantilla.
                        const image = barcodeImages[area];
                        const scale = Math.min(place.widthMm / image.width, place.heightMm / image.height);
                        const width = mm(image.width * scale);
                        const height = mm(image.height * scale);
                        doc.save().translate(mm(x + place.centerX * toMmX), mm(y + place.centerY * toMmY));
                        if (place.angle) doc.rotate(place.angle);
                        doc.image(image as unknown as Buffer, -width / 2, -height / 2, { width, height });
                        doc.restore();
                    }
                    if (cutMarks) for (const cx of [x, x + metrics.labelWidthMm]) for (const cy of [y, y + metrics.labelHeightMm]) { doc.lineWidth(0.4).moveTo(mm(cx - 1.5), mm(cy)).lineTo(mm(cx + 1.5), mm(cy)).stroke(); doc.moveTo(mm(cx), mm(cy - 1.5)).lineTo(mm(cx), mm(cy + 1.5)).stroke(); }
                    index++;
                    if (index % 25 === 0) await new Promise<void>(resolve => setImmediate(resolve));
                    assertWritable();
                }
                await progress(index);
            }
            assertWritable();
            doc.end(); await written;
            await this.labelCodes.complete(ctx, input.batchCode);
            await onProgress?.(100);
            const print: LabelPrintPlan = { codes: printedCodes, batches: [...printedBatches], prints: [...prints], reprint };
            return { name, labels: index, pages: Math.ceil(index / capacity), labelWidthMm: metrics.labelWidthMm, labelHeightMm: metrics.labelHeightMm, print };
        } catch (error) { doc.destroy(); output.destroy(); await unlink(target).catch(() => {}); throw error; }
    }
}
