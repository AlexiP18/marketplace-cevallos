/**
 * ECOMM-142: variables de las etiquetas, agrupadas en las pestañas del editor. Módulo puro: lo usan el editor del
 * dashboard, el renderizador y el Worker que genera el PDF.
 */
export type LabelField =
    | 'producto' | 'codigo' | 'sku' | 'talla' | 'color' | 'capellada' | 'suela' | 'precio' | 'codigoBarras' | 'foto'
    | 'logoNegocio' | 'nombreNegocio' | 'paginaWeb' | 'celular' | 'email' | 'qrInstagram' | 'qrFacebook' | 'qrTiktok'
    | 'barcode' | 'qr' | 'qrTaller' | 'qrLink';

export type LabelFieldGroup = 'BUSINESS' | 'PRODUCT' | 'CODES';
export const LABEL_FIELD_GROUPS: Array<{ id: LabelFieldGroup | 'GENERAL'; label: string }> = [
    { id: 'BUSINESS', label: 'Mi negocio' },
    { id: 'PRODUCT', label: 'Producto' },
    { id: 'CODES', label: 'Códigos' },
    { id: 'GENERAL', label: 'General' },
];

/**
 * `legacy`: ya no se ofrece en el editor, pero las plantillas guardadas que la usan se siguen dibujando (ECOMM-179:
 * «Texto de barras» repetía el SKU). `business`: dato de «Mi almacén» que necesita la variable para poder usarse.
 */
export const LABEL_FIELDS: Array<{ key: LabelField; label: string; description: string; group: LabelFieldGroup; legacy?: true; business?: 'website' | 'instagram' | 'facebook' | 'tiktok' }> = [
    { key: 'logoNegocio', label: 'Logo del negocio', description: 'Logo del almacén dueño del producto', group: 'BUSINESS' },
    { key: 'nombreNegocio', label: 'Nombre del negocio', description: 'Nombre comercial del almacén', group: 'BUSINESS' },
    { key: 'paginaWeb', label: 'Página web', description: 'Sitio web del almacén', group: 'BUSINESS', business: 'website' },
    { key: 'celular', label: 'N.° de celular', description: 'Celular de contacto del negocio', group: 'BUSINESS' },
    { key: 'email', label: 'Correo', description: 'Correo visible del negocio', group: 'BUSINESS' },
    { key: 'qrInstagram', label: 'QR de Instagram', description: 'QR al Instagram del negocio', group: 'BUSINESS', business: 'instagram' },
    { key: 'qrFacebook', label: 'QR de Facebook', description: 'QR al Facebook del negocio', group: 'BUSINESS', business: 'facebook' },
    { key: 'qrTiktok', label: 'QR de TikTok', description: 'QR al TikTok del negocio', group: 'BUSINESS', business: 'tiktok' },
    { key: 'producto', label: 'Nombre', description: 'Nombre del modelo', group: 'PRODUCT' },
    { key: 'codigo', label: 'Código', description: 'Código general del producto', group: 'PRODUCT' },
    { key: 'sku', label: 'SKU', description: 'Identificador de la variante', group: 'PRODUCT' },
    { key: 'talla', label: 'Talla', description: 'Número de calzado', group: 'PRODUCT' },
    { key: 'color', label: 'Color', description: 'Combinación y muestras de color', group: 'PRODUCT' },
    { key: 'capellada', label: 'Capellada', description: 'Material de la capellada', group: 'PRODUCT' },
    { key: 'suela', label: 'Suela', description: 'Material o tipo de suela', group: 'PRODUCT' },
    { key: 'precio', label: 'Precio', description: 'Precio final de la variante', group: 'PRODUCT' },
    { key: 'foto', label: 'Foto del producto', description: 'Imagen asignada al producto', group: 'PRODUCT' },
    { key: 'qrLink', label: 'QR de un enlace', description: 'QR a cualquier enlace https que escribas', group: 'CODES' },
    { key: 'qrTaller', label: 'QR del taller', description: 'QR a la página del taller en la tienda', group: 'CODES' },
    { key: 'barcode', label: 'Código de barras', description: 'Código único de cada caja, con el SKU debajo; lo lee una pistola 1D', group: 'CODES' },
    { key: 'codigoBarras', label: 'Texto de barras', description: 'Número del código de barras, como texto', group: 'CODES', legacy: true },
    { key: 'qr', label: 'QR de alistamiento', description: 'El QR real se emite al generar el PDF; el del lienzo es solo un ejemplo', group: 'CODES' },
];

/** ECOMM-179: dato de «Mi almacén» que le falta a una variable del negocio, o null si se puede usar. */
export function missingBusinessData(field: { business?: 'website' | 'instagram' | 'facebook' | 'tiktok' }, business?: Pick<LabelBusiness, 'website' | 'instagram' | 'facebook' | 'tiktok'> | null): string | null {
    if (!field.business || !business || business[field.business]) return null;
    const names = { website: 'la página web', instagram: 'el enlace de Instagram', facebook: 'el enlace de Facebook', tiktok: 'el enlace de TikTok' };
    return `Agrega ${names[field.business]} (https) en Mi almacén para usar esta variable.`;
}

export const FIELD_LABELS = Object.fromEntries(LABEL_FIELDS.map(field => [field.key, field.label])) as Record<LabelField, string>;
/** Variables que se dibujan como imagen (foto, logo y códigos); el resto son texto. */
export const IMAGE_FIELDS: readonly LabelField[] = ['foto', 'logoNegocio', 'barcode', 'qr', 'qrInstagram', 'qrFacebook', 'qrTiktok', 'qrTaller', 'qrLink'];
/** QR que no cambian entre etiquetas: se generan con el enlace del negocio o el escrito en el área. */
export const LINK_QR_FIELDS: readonly LabelField[] = ['qrInstagram', 'qrFacebook', 'qrTiktok', 'qrTaller', 'qrLink'];
export const isImageField = (field: string) => (IMAGE_FIELDS as readonly string[]).includes(field);
export const isLabelField = (field: unknown): field is LabelField => typeof field === 'string' && field in FIELD_LABELS;

/** Enlace del QR libre: solo https, hasta 300 caracteres. */
export function validLabelLink(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const link = value.trim();
    if (!link || link.length > 300) return null;
    try { return new URL(link).protocol === 'https:' ? link : null; } catch { return null; }
}

/** Datos del negocio para las variables de «Mi negocio». */
export type LabelBusiness = {
    name: string; phone: string; email: string; website: string; storefrontUrl: string;
    instagram: string; facebook: string; tiktok: string;
};

/** ECOMM-168: variable obligatoria en toda plantilla: el QR individual que se escanea en Bodega › Alistamiento. */
export const PICKING_QR_FIELD: LabelField = 'qr';
export const PICKING_QR_REQUIRED_MESSAGE = 'Agrega la variable «QR de alistamiento» al lienzo: es obligatoria, porque es el QR que se escanea en Alistamiento.';
/** ECOMM-168: si el diseño guardado (objetos del lienzo) incluye el QR de alistamiento. */
export function designHasPickingQr(objects: unknown): boolean {
    return designHasField(objects, PICKING_QR_FIELD);
}

/** ECOMM-205: el código de barras (Code128 del SKU) también es obligatorio en toda etiqueta de caja. */
export const BARCODE_FIELD: LabelField = 'barcode';
export const BARCODE_REQUIRED_MESSAGE = 'Agrega la variable «Código de barras» al lienzo: es obligatoria, porque lleva el SKU con el modelo, el color, la capellada, la suela y la talla.';
/** Variables que toda plantilla debe llevar: el QR de alistamiento y el código de barras. */
export const REQUIRED_LABEL_FIELDS: readonly LabelField[] = [PICKING_QR_FIELD, BARCODE_FIELD];

export function designHasField(objects: unknown, field: LabelField): boolean {
    return Array.isArray(objects) && objects.some(object => {
        const data = (object as { data?: { field?: unknown } } | null)?.data;
        return data?.field === field;
    });
}

/** ECOMM-205: mensaje de la primera variable obligatoria que falta, o `null` si el diseño las tiene todas. */
export function missingRequiredField(objects: unknown): string | null {
    if (!designHasPickingQr(objects)) return PICKING_QR_REQUIRED_MESSAGE;
    if (!designHasField(objects, BARCODE_FIELD)) return BARCODE_REQUIRED_MESSAGE;
    return null;
}
