import { Footprints } from 'lucide-react';
import { useState } from 'react';

/** ECOMM-212: ficha del calzado de una caja, como la devuelve el servidor (`WarehouseProductInfo`). */
export type ProductInfo = {
    variantId: string; sku: string; productId: string; productName: string; productCode: string; variantName: string;
    attributes: { talla: string; color: string; capellada: string; suela: string };
    /** Tonos HEX del color, en su orden. */ colorCodes: string[];
    featuredAsset: { preview: string } | null;
};

/** ECOMM-169: foto del calzado; sin foto (o si no carga), un icono del mismo tamaño. */
export function ShoeThumb({ src, alt, size = 'md' }: { src?: string | null; alt: string; size?: 'sm' | 'md' | 'lg' }) {
    const [failed, setFailed] = useState(false);
    const box = size === 'sm' ? 'size-8' : size === 'lg' ? 'size-16' : 'size-11';
    if (!src || failed) return <span className={`grid ${box} shrink-0 place-items-center rounded-md border bg-muted text-muted-foreground`} role="img" aria-label={`${alt} (sin foto)`}><Footprints className="size-4" aria-hidden="true" /></span>;
    return <img src={`${src}${src.includes('?') ? '&' : '?'}preset=thumb`} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`${box} shrink-0 rounded-md border bg-white object-contain p-0.5`} data-shoe-photo />;
}

export const productTitle = (product: ProductInfo | null | undefined, sku: string) => product?.productName ? `${product.productName}${product.productCode ? ` (${product.productCode})` : ''}` : sku;

/** Muestra de los tonos del color. Decorativa: el nombre del color va siempre escrito al lado. */
export function ColorDots({ codes }: { codes: string[] }) {
    if (!codes.length) return null;
    return <span className="inline-flex shrink-0 -space-x-1" aria-hidden="true">{codes.map((code, index) => <span key={`${code}-${index}`} className="size-3.5 rounded-full border border-foreground/40" style={{ backgroundColor: code }} />)}</span>;
}

/** Talla, color, capellada y suela, cada uno con su nombre. Sin opciones, el nombre de la variante. */
export function ProductFeatures({ product }: { product: ProductInfo }) {
    const { talla, color, capellada, suela } = product.attributes;
    const items = ([['Talla', talla], ['Color', color], ['Capellada', capellada], ['Suela', suela]] as const).filter(([, value]) => value);
    if (!items.length) return <span className="block text-xs text-muted-foreground">{product.variantName}</span>;
    return <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs" data-product-features>{items.map(([label, value]) => <span key={label} className="inline-flex items-center gap-1">
        <span className="text-muted-foreground">{label}</span>{' '}
        {label === 'Color' && <ColorDots codes={product.colorCodes} />}<span className="font-medium text-foreground">{value}</span>
    </span>)}</span>;
}

/** Foto, nombre, características y SKU de una caja: la misma ficha en las tablas, las lecturas y los avisos. */
export function ProductSummary({ product, sku, size }: { product: ProductInfo | null | undefined; sku: string; size?: 'sm' | 'md' | 'lg' }) {
    const title = productTitle(product, sku);
    return <span className="flex min-w-0 items-start gap-3">
        <ShoeThumb src={product?.featuredAsset?.preview} alt={title} size={size} />
        <span className="block min-w-0 space-y-0.5">
            <span className="block font-medium">{title}</span>
            {product && <ProductFeatures product={product} />}
            {title !== sku && <span className="block font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">{sku}</span>}
        </span>
    </span>;
}
