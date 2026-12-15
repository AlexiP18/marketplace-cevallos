import { api } from '@vendure/dashboard';
import { fabric } from 'fabric';
import {
    Award,
    Barcode,
    Building2,
    Camera,
    CircleDollarSign,
    Footprints,
    Globe,
    Hash,
    Heart,
    ImageIcon,
    Layers,
    Leaf,
    Link2,
    Mail,
    MapPin,
    Music2,
    Package,
    Palette,
    Phone,
    QrCode,
    Ruler,
    ScanLine,
    ShieldCheck,
    Sparkles,
    Star,
    Store,
    Truck,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FIELD_LABELS, isImageField, LABEL_FIELDS, type LabelField } from '../shared/label-fields';
import { parseReprintList } from '../shared/receipt-reprint';
import { areaContentBox, barcodeImage, boxBarcodePreview, labelColors, labelFields, type LabelTemplateDraft, type LabelVariant } from './label-renderer';

export type SavedTemplate = LabelTemplateDraft & { id: string };
export type ProductChoice = { id: string; name: string; customFields?: { codigo?: string | null } | null };
export type GridBounds = { fromColumn: number; toColumn: number; fromRow: number; toRow: number };
export type BorderStyle = 'none' | 'solid' | 'dashed' | 'dotted';
export type HorizontalAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type Rotation = 0 | 90 | 180 | 270;
export type ColorShape = 'circle' | 'square' | 'star' | 'heart';
export type AreaStyle = {
    marginMm: number;
    paddingMm: number;
    rotation: Rotation;
    colorShape: ColorShape;
    backgroundColor: string;
    borderColor: string;
    borderWidthMm: number;
    borderStyle: BorderStyle;
    contentScale: number;
    textColor: string;
    fontFamily: string;
    fontWeight: 'normal' | 'bold';
    fontStyle: 'normal' | 'italic';
    horizontalAlign: HorizontalAlign;
    verticalAlign: VerticalAlign;
    textSizeMm: number | null;
};
export type AreaContent =
    | { kind: 'field'; field: LabelField; link?: string }
    | { kind: 'text'; text: string }
    | { kind: 'image'; image: string };
export type GridArea = GridBounds & AreaStyle & { id: string } & AreaContent;
export type NewArea = AreaStyle & AreaContent;
export type GridPoint = { column: number; row: number };

export const templatesQuery = `query FootwearLabelTemplates { labelTemplates { id name widthMm heightMm design } }`;
export const saveTemplateMutation = `mutation SaveFootwearLabelTemplate($input: SaveLabelTemplateInput!) { saveLabelTemplate(input: $input) { id name widthMm heightMm design } }`;
export const deleteTemplateMutation = `mutation DeleteFootwearLabelTemplate($id: ID!) { deleteLabelTemplate(id: $id) { result message } }`;
export const productsQuery = `query FootwearLabelProducts($search: String!) { products(options: { take: 30, filter: { _or: [{ name: { contains: $search } }, { codigo: { contains: $search } }] } }) { items { id name customFields { codigo } } } }`;
export const businessLogoQuery = `query FootwearLabelBusinessLogo($productId: ID!, $sellerProfileId: ID) { labelProductBusinessLogo(productId: $productId, sellerProfileId: $sellerProfileId) { status logo { preview } candidates { id name hasLogo } business { name phone email website storefrontUrl instagram facebook tiktok } } }`;
const variantFields = `id name sku priceWithTax currencyCode customFields { codigoBarras colores { nombre codigo } }
            featuredAsset { preview }
            stockLevels { stockOnHand }
            product { id name customFields { codigo } featuredAsset { preview } }
            options { name group { code } customFields { colores { nombre codigo } } }`;
export const anyVariantQuery = `query FootwearLabelAnyVariant { productVariants(options: { take: 1 }) { items { ${variantFields} } } }`;
export const warehouseBusinessQuery = `query FootwearLabelWarehouseBusiness { labelWarehouseBusiness { status logo { preview } candidates { id name hasLogo } business { name phone email website storefrontUrl instagram facebook tiktok } } }`;
export const variantsQuery = `query FootwearLabelVariants($productId: ID!, $skip: Int!, $take: Int!) {
    productVariants(productId: $productId, options: { take: $take, skip: $skip }) {
        totalItems
        items {
            id name sku priceWithTax currencyCode customFields { codigoBarras colores { nombre codigo } }
            featuredAsset { preview }
            stockLevels { stockOnHand }
            product { name customFields { codigo } featuredAsset { preview } }
            options { name group { code } customFields { colores { nombre codigo } } }
        }
    }
}`;

export const COLUMNS = 12;
export const ROWS = 8;
export const SCALE = 4;

/** ECOMM-142: ícono de cada variable; las variables y sus pestañas viven en `shared/label-fields.ts`. */
export const FIELD_ICONS: Record<LabelField, LucideIcon> = {
    producto: Package,
    codigo: Hash,
    sku: ScanLine,
    talla: Ruler,
    color: Palette,
    capellada: Layers,
    suela: Footprints,
    precio: CircleDollarSign,
    codigoBarras: Hash,
    foto: ImageIcon,
    logoNegocio: Store,
    nombreNegocio: Building2,
    paginaWeb: Globe,
    celular: Phone,
    email: Mail,
    qrInstagram: Camera,
    qrFacebook: Users,
    qrTiktok: Music2,
    barcode: Barcode,
    qr: ScanLine,
    qrTaller: QrCode,
    qrLink: Link2,
};

export const FIELDS = LABEL_FIELDS.map(field => ({ ...field, icon: FIELD_ICONS[field.key] }));

/** Íconos para la pestaña General: se incorporan como imagen PNG, como una imagen fija. */
export const LABEL_ICONS: Array<{ id: string; label: string; icon: LucideIcon }> = [
    { id: 'footprints', label: 'Calzado', icon: Footprints },
    { id: 'heart', label: 'Corazón', icon: Heart },
    { id: 'star', label: 'Estrella', icon: Star },
    { id: 'award', label: 'Calidad', icon: Award },
    { id: 'leaf', label: 'Natural', icon: Leaf },
    { id: 'sparkles', label: 'Nuevo', icon: Sparkles },
    { id: 'shield', label: 'Garantía', icon: ShieldCheck },
    { id: 'truck', label: 'Envío', icon: Truck },
    { id: 'phone', label: 'Teléfono', icon: Phone },
    { id: 'mail', label: 'Correo', icon: Mail },
    { id: 'map', label: 'Ubicación', icon: MapPin },
    { id: 'store', label: 'Tienda', icon: Store },
];

export const DEFAULT_AREA_STYLE: AreaStyle = {
    marginMm: 0,
    paddingMm: 0.5,
    rotation: 0,
    colorShape: 'circle',
    backgroundColor: '#ffffff',
    borderColor: '#111827',
    borderWidthMm: 0.25,
    borderStyle: 'solid',
    contentScale: 100,
    textColor: '#111827',
    fontFamily: 'Arial',
    fontWeight: 'normal',
    fontStyle: 'normal',
    horizontalAlign: 'center',
    verticalAlign: 'middle',
    textSizeMm: null,
};

export { INITIAL_SHEET_LAYOUT } from '../shared/sheet-layout';

/** Dibuja un ícono de lucide en PNG de 256 px (el Worker solo acepta imágenes PNG, JPEG o WebP). */
export async function iconImage(icon: LucideIcon, color: string) {
    const markup = renderToStaticMarkup(createElement(icon, { size: 256, color, strokeWidth: 2 }));
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('No se pudo dibujar el ícono.'));
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    canvas.getContext('2d')!.drawImage(image, 0, 0, 256, 256);
    return canvas.toDataURL('image/png');
}

export function logoNotice(status: NonNullable<LabelVariant['businessLogo']>['status'], canChoose = false) {
    if (status === 'MISSING') return 'El negocio asociado no tiene logo. Agrégalo en Multivendedor → Mi almacén.';
    if (status === 'AMBIGUOUS') return 'El producto pertenece a varios negocios. Selecciona el negocio para esta etiqueta.';
    if (status === 'NO_SELLER') return canChoose ? 'El producto no tiene un negocio asociado. Selecciona el negocio para esta etiqueta.' : 'No se encontró un negocio asociado al producto en este canal.';
    return '';
}

export function areaLabel(area: GridArea) {
    if (area.kind === 'field') return FIELD_LABELS[area.field];
    return area.kind === 'text' ? 'Texto fijo' : 'Imagen fija';
}

export function isTextArea(area: GridArea) {
    return area.kind === 'text' || (area.kind === 'field' && !isImageField(area.field));
}

export function textSizing(
    area: GridArea,
    widthMm: number,
    heightMm: number,
    density: number,
    labelMargin: number,
    sample?: ReturnType<typeof labelFields>,
    sampleColors: ReturnType<typeof labelColors> = [],
) {
    const box = areaContentBox(widthMm * SCALE, heightMm * SCALE, area, area.marginMm, area.paddingMm, density, labelMargin);
    const sideways = area.rotation === 90 || area.rotation === 270;
    const availableWidth = sideways ? box.height : box.width;
    const availableHeight = sideways ? box.width : box.height;
    if (area.kind === 'field' && area.field === 'color') {
        const names = sampleColors.length ? sampleColors.map(color => color.name) : ['Color'];
        const width = 27 + Math.max(...names.map(name => new fabric.Text(name, { fontSize: 20, fontFamily: area.fontFamily, fontWeight: area.fontWeight, fontStyle: area.fontStyle }).width || 0));
        const fit = Math.min(availableWidth / width, availableHeight / (names.length * 25));
        const maxMm = Math.max(0.5, Math.min(30, Math.floor(20 * fit / SCALE * 2) / 2));
        return { maxMm, automaticMm: Math.max(0.5, Math.min(maxMm, Math.round(20 * fit * area.contentScale / 100 / SCALE * 2) / 2)) };
    }
    const field = area.kind === 'field' && area.field !== 'qr' ? (area.field === 'barcode' ? 'codigoBarras' : area.field) : null;
    const value = area.kind === 'text' ? area.text : field ? String(sample?.[field] || FIELD_LABELS[field as LabelField]) : '';
    const text = new fabric.Textbox(value || 'Texto', {
        width: Math.max(1, availableWidth),
        fontSize: 2,
        fontFamily: area.fontFamily,
        fontWeight: area.fontWeight,
        fontStyle: area.fontStyle,
        lineHeight: 1,
    });
    const height = Math.max(1, availableHeight);
    let low = 2;
    let high = 120;
    for (let index = 0; index < 9; index++) {
        const middle = (low + high) / 2;
        text.set('fontSize', middle);
        text.initDimensions();
        if (text.getScaledHeight() <= height) low = middle;
        else high = middle;
    }
    const maxMm = Math.max(0.5, Math.min(30, Math.floor(low / SCALE * 2) / 2));
    const initialPx = Math.max(7, Math.min(20, availableHeight * 0.55)) * area.contentScale / 100;
    const automaticMm = Math.max(0.5, Math.min(maxMm, Math.round(initialPx / SCALE * 2) / 2));
    return { maxMm, automaticMm };
}

export function safeBarcode(value: string) {
    try { return barcodeImage(value); } catch { return ''; }
}

/** ECOMM-207: ejemplo del código de barras de la caja, con el SKU de la variante debajo. */
export function safeBoxBarcode(sku: string) {
    try { return boxBarcodePreview(sku); } catch { return ''; }
}

export async function fetchVariants(productId: string, sellerProfileId: string, needsLogo: boolean): Promise<LabelVariant[]> {
    const labelProductBusinessLogo = needsLogo
        ? (await api.query<{ labelProductBusinessLogo: NonNullable<LabelVariant['businessLogo']> }>(businessLogoQuery, { productId, sellerProfileId: sellerProfileId || undefined })).labelProductBusinessLogo
        : undefined;
    const variants: LabelVariant[] = [];
    while (true) {
        const response = await api.query<{ productVariants: { totalItems: number; items: LabelVariant[] } }>(variantsQuery, { productId, skip: variants.length, take: 100 });
        variants.push(...response.productVariants.items.map(variant => ({ ...variant, businessLogo: labelProductBusinessLogo })));
        if (!response.productVariants.items.length || variants.length >= response.productVariants.totalItems) return variants;
    }
}

/**
 * Variante para la vista de ejemplo. ECOMM-199: si el producto indicado no tiene variantes (o no se indicó), se usa la
 * primera variante del canal; antes el lienzo quedaba sin datos cuando el primer producto aún no tenía variantes.
 */
export async function fetchSampleVariant(productId: string, sellerProfileId: string) {
    let variant = productId
        ? (await api.query<{ productVariants: { items: LabelVariant[] } }>(variantsQuery, { productId, skip: 0, take: 1 })).productVariants.items[0]
        : undefined;
    let owner = productId;
    if (!variant) {
        const any = (await api.query<{ productVariants: { items: Array<LabelVariant & { product: { id: string } }> } }>(anyVariantQuery)).productVariants.items[0];
        variant = any;
        owner = any?.product.id ?? '';
    }
    if (!variant) return null;
    const logo = (await api.query<{ labelProductBusinessLogo: NonNullable<LabelVariant['businessLogo']> }>(businessLogoQuery, { productId: owner, sellerProfileId: sellerProfileId || undefined })).labelProductBusinessLogo;
    return { ...variant, businessLogo: logo };
}

export async function fetchWarehouseBusiness() {
    return (await api.query<{ labelWarehouseBusiness: NonNullable<LabelVariant['businessLogo']> }>(warehouseBusinessQuery)).labelWarehouseBusiness;
}

export function range(first: GridPoint, last: GridPoint) {
    return {
        fromColumn: Math.min(first.column, last.column),
        toColumn: Math.max(first.column, last.column),
        fromRow: Math.min(first.row, last.row),
        toRow: Math.max(first.row, last.row),
    };
}

export function contains(area: GridBounds, point: GridPoint) {
    return point.column >= area.fromColumn && point.column <= area.toColumn && point.row >= area.fromRow && point.row <= area.toRow;
}

export function overlaps(first: GridArea, second: GridBounds) {
    return first.fromColumn <= second.toColumn && first.toColumn >= second.fromColumn && first.fromRow <= second.toRow && first.toRow >= second.fromRow;
}

export function gridAreasFromDesign(design: string): GridArea[] {
    try {
        const parsed = JSON.parse(design) as {
            objects?: Array<{
                data?: {
                    field?: unknown;
                    grid?: unknown;
                    kind?: unknown;
                    text?: unknown;
                    image?: unknown;
                    marginMm?: unknown;
                    paddingMm?: unknown;
                    rotation?: unknown;
                    colorShape?: unknown;
                    backgroundColor?: unknown;
                    borderColor?: unknown;
                    borderWidthMm?: unknown;
                    borderStyle?: unknown;
                    contentScale?: unknown;
                    textColor?: unknown;
                    fontFamily?: unknown;
                    fontWeight?: unknown;
                    fontStyle?: unknown;
                    horizontalAlign?: unknown;
                    verticalAlign?: unknown;
                    textSizeMm?: unknown;
                    link?: unknown;
                };
            }>;
        };
        return (parsed.objects || []).flatMap<GridArea>((object, index) => {
            const data = object.data;
            const grid = data?.grid;
            if (!grid || typeof grid !== 'object' || !data) return [];
            const values = grid as Partial<GridArea>;
            if (![values.fromColumn, values.toColumn, values.fromRow, values.toRow].every(Number.isInteger)) return [];
            const bounds: GridBounds & AreaStyle & { id: string } = {
                id: `area-${index}`,
                fromColumn: values.fromColumn!,
                toColumn: values.toColumn!,
                fromRow: values.fromRow!,
                toRow: values.toRow!,
                marginMm: typeof data.paddingMm === 'number' && typeof data.marginMm === 'number' ? Math.max(0, Math.min(10, data.marginMm)) : 0,
                paddingMm: typeof data.paddingMm === 'number'
                    ? Math.max(0, Math.min(10, data.paddingMm))
                    : typeof data.marginMm === 'number'
                      ? Math.max(0, Math.min(10, data.marginMm))
                      : DEFAULT_AREA_STYLE.paddingMm,
                rotation: data.rotation === 90 || data.rotation === 180 || data.rotation === 270 ? data.rotation : 0,
                colorShape: data.colorShape === 'square' || data.colorShape === 'star' || data.colorShape === 'heart' ? data.colorShape : 'circle',
                backgroundColor: typeof data.backgroundColor === 'string' ? data.backgroundColor : DEFAULT_AREA_STYLE.backgroundColor,
                borderColor: typeof data.borderColor === 'string' ? data.borderColor : DEFAULT_AREA_STYLE.borderColor,
                borderWidthMm: typeof data.borderWidthMm === 'number' ? Math.max(0, Math.min(5, data.borderWidthMm)) : DEFAULT_AREA_STYLE.borderWidthMm,
                borderStyle: data.borderStyle === 'none' || data.borderStyle === 'solid' || data.borderStyle === 'dashed' || data.borderStyle === 'dotted' ? data.borderStyle : DEFAULT_AREA_STYLE.borderStyle,
                contentScale: typeof data.contentScale === 'number' ? Math.max(25, Math.min(200, data.contentScale)) : DEFAULT_AREA_STYLE.contentScale,
                textColor: typeof data.textColor === 'string' ? data.textColor : DEFAULT_AREA_STYLE.textColor,
                fontFamily: typeof data.fontFamily === 'string' ? data.fontFamily : DEFAULT_AREA_STYLE.fontFamily,
                fontWeight: data.fontWeight === 'bold' ? ('bold' as const) : ('normal' as const),
                fontStyle: data.fontStyle === 'italic' ? ('italic' as const) : ('normal' as const),
                horizontalAlign: data.horizontalAlign === 'left' || data.horizontalAlign === 'right' ? data.horizontalAlign : ('center' as const),
                verticalAlign: data.verticalAlign === 'top' || data.verticalAlign === 'bottom' ? data.verticalAlign : ('middle' as const),
                textSizeMm: typeof data.textSizeMm === 'number' && Number.isFinite(data.textSizeMm) ? Math.max(0.5, Math.min(30, data.textSizeMm)) : null,
            };
            if (data.kind === 'text' && typeof data.text === 'string') return [{ ...bounds, kind: 'text' as const, text: data.text }];
            if (data.kind === 'image' && typeof data.image === 'string') return [{ ...bounds, kind: 'image' as const, image: data.image }];
            if (typeof data.field === 'string' && data.field in FIELD_LABELS) {
                return [{ ...bounds, kind: 'field' as const, field: data.field as LabelField, ...(data.field === 'qrLink' ? { link: typeof data.link === 'string' ? data.link : '' } : {}) }];
            }
            return [];
        });
    } catch {
        return [];
    }
}

export function createDesign(areas: GridArea[], widthMm: number, heightMm: number, density: number, labelMargin: number, cutMarks: boolean) {
    const objects = areas.map(area => {
        const grid = { fromColumn: area.fromColumn, toColumn: area.toColumn, fromRow: area.fromRow, toRow: area.toRow };
        const box = areaContentBox(widthMm * SCALE, heightMm * SCALE, grid, area.marginMm, area.paddingMm, density, labelMargin);
        const rotated = area.rotation === 90 || area.rotation === 270;
        const style = {
            grid,
            marginMm: area.marginMm,
            paddingMm: area.paddingMm,
            rotation: area.rotation,
            colorShape: area.colorShape,
            backgroundColor: area.backgroundColor,
            borderColor: area.borderColor,
            borderWidthMm: area.borderWidthMm,
            borderStyle: area.borderStyle,
            contentScale: area.contentScale,
            textColor: area.textColor,
            fontFamily: area.fontFamily,
            fontWeight: area.fontWeight,
            fontStyle: area.fontStyle,
            horizontalAlign: area.horizontalAlign,
            verticalAlign: area.verticalAlign,
            textSizeMm: area.textSizeMm,
        };
        const background = new fabric.Rect({ left: box.borderLeft, top: box.borderTop, width: box.borderWidth, height: box.borderHeight, fill: area.backgroundColor, strokeWidth: 0, data: style }).toObject(['data']);
        const border = area.borderStyle === 'none' || !area.borderWidthMm
            ? null
            : new fabric.Rect({
                  left: box.borderLeft,
                  top: box.borderTop,
                  width: box.borderWidth,
                  height: box.borderHeight,
                  fill: 'transparent',
                  stroke: area.borderColor,
                  strokeWidth: area.borderWidthMm * SCALE,
                  strokeDashArray: area.borderStyle === 'dashed' ? [8, 5] : area.borderStyle === 'dotted' ? [2, 3] : undefined,
              }).toObject();
        if (area.kind === 'image' || (area.kind === 'field' && isImageField(area.field))) {
            const data = area.kind === 'image'
                ? { kind: 'image', image: area.image, ...style }
                : { field: area.field, ...(area.field === 'qrLink' ? { link: area.link ?? '' } : {}), ...style };
            const content = new fabric.Group([new fabric.Rect({ width: box.width, height: box.height, fill: 'transparent', strokeWidth: 0 })], { left: box.left, top: box.top, data }).toObject(['data']);
            return border ? [background, content, border] : [background, content];
        }
        const value = area.kind === 'text' ? area.text : `{{${area.field}}}`;
        const text = new fabric.Textbox(value, {
            left: box.left,
            top: box.top,
            width: rotated ? box.height : box.width,
            fontSize: area.textSizeMm ? area.textSizeMm * SCALE : Math.max(7, Math.min(20, (rotated ? box.width : box.height) * 0.55)) * area.contentScale / 100,
            fill: area.textColor,
            fontFamily: area.fontFamily,
            fontWeight: area.fontWeight,
            fontStyle: area.fontStyle,
            textAlign: area.horizontalAlign,
            lineHeight: 1,
        });
        text.set({ data: area.kind === 'text' ? { kind: 'text', text: area.text, ...style } : { field: area.field, ...style } });
        const content = text.toObject(['data']);
        return border ? [background, content, border] : [background, content];
    }).flat();
    return JSON.stringify({ version: fabric.version, gridDensity: density, labelMargin, cutMarks, objects, background: '#ffffff' });
}

/** ECOMM-200: reimpresión de un ingreso de bodega, desde el enlace «Imprimir etiquetas» de Recepción. */
export type ReceiptReprint = { batch: string; variantId: string; pairs: number };

/** Lee `?lote=&variante=&pares=`, con o sin comillas; devuelve `null` si falta algo o no es válido. Un PDF admite hasta 1000 etiquetas. */
export function readReceiptReprint(search: string): ReceiptReprint | null {
    const params = new URLSearchParams(search);
    // El router de TanStack escribe entre comillas los valores que parecen números (`variante="387"`).
    const read = (name: string) => (params.get(name) ?? '').replace(/^"(.*)"$/, '$1');
    const batch = read('lote');
    const variantId = read('variante');
    const pairs = Number(read('pares'));
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(batch) || !/^\d+$/.test(variantId) || !Number.isInteger(pairs) || pairs < 1) return null;
    return { batch, variantId, pairs: Math.min(pairs, 1000) };
}

/**
 * ECOMM-205: uno o varios ingresos del enlace. `?lotes=` (varios, desde la tabla de combinaciones) o, si falta, el
 * ingreso único de `?lote=&variante=&pares=`. Vacío si no es válido.
 */
export function readReceiptReprints(search: string): ReceiptReprint[] {
    const list = new URLSearchParams(search).get('lotes');
    if (list) return parseReprintList(list).map(entry => ({ ...entry, pairs: Math.min(entry.pairs, 1000) }));
    const single = readReceiptReprint(search);
    return single ? [single] : [];
}

/** ECOMM-221: `orden=` es la orden de ingreso de la que vienen las cajas; vacío si falta. */
export const readReceiptOrder = (search: string) => new URLSearchParams(search).get('orden')?.match(/^"?([a-f0-9-]{36})"?$/)?.[1] ?? '';

/** ECOMM-212: `solo=recepcion` imprime nada más las cajas del ingreso que no tienen percha. */
export const readOnlyReception = (search: string) => (new URLSearchParams(search).get('solo') ?? '').replace(/"/g, '') === 'recepcion';

export const reprintVariantQuery = `query ReceiptReprintVariant($id: ID!) { productVariant(id: $id) { id sku product { id name customFields { codigo } } } }`;

/** ECOMM-205: impresiones anteriores del ingreso, para avisar antes de reimprimir. */
/** ECOMM-223: anota como impresas las etiquetas del PDF antes de descargarlo o imprimirlo. */
export const confirmLabelsMutation = `mutation ConfirmMarketplaceLabels($id: ID!) { confirmMarketplaceLabels(id: $id) { labels reprint } }`;
export const batchPrintsQuery = `query LabelBatchPrints($batchId: String!) { labelBatchPrints(batchId: $batchId) { createdAt labels actorName } }`;
export type BatchPrint = { createdAt: string; labels: number; actorName: string };

/** «Ya se imprimió 2 veces; la última, 3 etiquetas el 10/12/26 15:20 por Ana.» o vacío si es la primera. */
/**
 * ECOMM-205: un PDF con varios ingresos deja una fila por ingreso. Se cuentan como una impresión las filas del mismo
 * turno (la primera de cada ingreso, la segunda de cada ingreso…), con la suma de sus etiquetas y la fecha más reciente.
 */
export function printRounds(lists: BatchPrint[][]): BatchPrint[] {
    const rounds = Math.max(0, ...lists.map(list => list.length));
    return Array.from({ length: rounds }, (_, index) => {
        const rows = lists.flatMap(list => list[index] ? [list[index]] : []);
        const latest = rows.reduce((a, b) => new Date(b.createdAt).getTime() > new Date(a.createdAt).getTime() ? b : a);
        return { createdAt: latest.createdAt, labels: rows.reduce((sum, row) => sum + row.labels, 0), actorName: latest.actorName };
    });
}

export function previousPrintsText(prints: BatchPrint[]) {
    const last = prints[prints.length - 1];
    if (!last) return '';
    const when = new Date(last.createdAt).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
    return `Ya se imprimió ${prints.length === 1 ? '1 vez' : `${prints.length} veces`}; la última, ${last.labels === 1 ? '1 etiqueta' : `${last.labels} etiquetas`} el ${when}${last.actorName ? ` por ${last.actorName}` : ''}.`;
}
