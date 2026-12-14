import { RASTER_EXTENSIONS, RASTER_FORMATS_LABEL, RASTER_MIME_TYPES } from '../../media/raster-types';

/**
 * ECOMM-135: ajustes al bundle del dashboard de Vendure 3.7 que no tienen punto de extensión. Se aplican en la
 * compilación (vite.config.mts) sobre el código sin minificar del paquete, y cada uno exige encontrar su fragmento:
 * si una actualización de Vendure lo cambia, la compilación falla en lugar de perder el ajuste sin avisar.
 *
 * - Selector de imágenes: la ventana de archivos solo muestra los formatos permitidos (sin SVG), al arrastrar se
 *   descartan los demás y el modal «Seleccionar imagen/asset» dice qué formatos se aceptan. El servidor los vuelve a
 *   comprobar (`assertRasterImage`).
 * - Idioma: la interfaz arranca en español de Ecuador (es-EC) en lugar del inglés.
 * - Mensajes (ECOMM-148): los avisos flotantes (sonner) salen arriba a la derecha, con colores por tipo y botón para
 *   cerrarlos, y se cierran solos (5 s; los de error, el tiempo que indique cada aviso).
 * - Imagen de la descripción (ECOMM-195): el modal «Insertar imagen» del editor de texto usa `dialog-fixed-frame`
 *   (dialog-frame.css): título y botones fijos, y solo el contenido se desplaza.
 */
export const ASSET_ACCEPT = [...RASTER_MIME_TYPES, ...RASTER_EXTENSIONS].join(',');
export const ASSET_TYPES_HINT = `Formatos permitidos: ${RASTER_FORMATS_LABEL}. No se aceptan SVG ni otros archivos.`;

/** Tipos para react-dropzone: tipo MIME → extensiones. */
const DROPZONE_ACCEPT: Record<string, string[]> = {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
    'image/gif': ['.gif'],
    'image/avif': ['.avif'],
};

type Patch = { id: string; find: RegExp; replace: string };

export const DASHBOARD_BUNDLE_PATCHES: Patch[] = [
    {
        id: 'asset-file-dialog',
        find: /(fileInput\.multiple = true;)/,
        replace: `$1 fileInput.accept = ${JSON.stringify(ASSET_ACCEPT)};`,
    },
    {
        id: 'asset-dropzone',
        find: /useDropzone\(\{\s*onDrop,\s*noClick: true\s*\}\)/,
        replace: `useDropzone({ onDrop, noClick: true, accept: ${JSON.stringify(DROPZONE_ACCEPT)} })`,
    },
    {
        id: 'asset-picker-hint',
        find: /\{ className: "sr-only", children: multiSelect \? "Browse and select one or more assets" : "Browse and select an asset" \}/,
        replace: `{ className: "text-sm text-muted-foreground", children: ${JSON.stringify(ASSET_TYPES_HINT)} }`,
    },
    {
        id: 'toaster-top-right',
        find: /(const Toaster = \(\{ \.\.\.props \}\) => \{[\s\S]{0,200}?theme,\s*)position: "top-center",/,
        replace: '$1position: "top-right", richColors: true, closeButton: true, duration: 5000, visibleToasts: 5, expand: true,',
    },
    {
        id: 'rich-text-image-dialog-frame',
        find: /jsxs\(DialogContent, \{ className: "sm:max-w-\[525px\]",/,
        replace: 'jsxs(DialogContent, { className: "sm:max-w-[525px] dialog-fixed-frame", "data-rich-text-image-dialog": "",',
    },
    {
        // ECOMM-219: los dos campos sueltos de ancho y alto pasan a ser ImageSizeField (image-size-field.tsx).
        id: 'rich-text-image-size',
        find: /jsxs\("div", \{ className: "grid grid-cols-2 gap-4", children: \[(?:(?!className: "grid grid-cols-2)[\s\S])*?id: "image-width"[\s\S]*?id: "image-height"[^}]*\}\)\s*\] \}\)\s*\] \}\)/,
        replace: 'jsx(globalThis.cevallosImageSize ?? "div", { src, width: String(width), height: String(height), onSize: (nextWidth, nextHeight) => { setWidth(nextWidth); setHeight(nextHeight); } })',
    },
    {
        // ECOMM-219: con ancho y alto, la imagen toma esa forma y recorta lo que sobra en lugar de deformarse. La tienda
        // aplica lo mismo en safe-html.ts.
        id: 'rich-text-image-shape',
        find: /(tag: this\.options\.allowBase64 \? "img\[src\]"[\s\S]{0,160}?renderHTML\(\{ HTMLAttributes \}\) \{\s*return \["img", mergeAttributes\(this\.options\.HTMLAttributes, HTMLAttributes)\)/,
        replace: '$1, Number(HTMLAttributes.width) > 0 && Number(HTMLAttributes.height) > 0 ? { style: `aspect-ratio: ${Number(HTMLAttributes.width)} / ${Number(HTMLAttributes.height)}; object-fit: cover` } : {})',
    },
    {
        id: 'default-language',
        find: /const defaultSettings = \{\s*displayLanguage: "en",\s*displayLocale: void 0,\s*contentLanguage: "en",/,
        replace: 'const defaultSettings = {\n  displayLanguage: "es",\n  displayLocale: "EC",\n  contentLanguage: "es",',
    },
];

/** Aplica los ajustes que encuentra en un archivo del bundle y devuelve cuáles aplicó. */
export function patchDashboardBundle(code: string): { code: string; applied: string[] } {
    const applied: string[] = [];
    for (const patch of DASHBOARD_BUNDLE_PATCHES) {
        if (!patch.find.test(code)) continue;
        code = code.replace(patch.find, patch.replace);
        applied.push(patch.id);
    }
    return { code, applied };
}

/** Archivos del bundle del dashboard (chunks sin minificar de `@vendure/dashboard/dist/bundle`). */
export const isDashboardBundleChunk = (id: string) => /\/@vendure\/dashboard\/dist\/bundle\/chunks\/[^/?]+\.js(?:\?.*)?$/.test(id.replaceAll('\\', '/'));
