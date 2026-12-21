import { Footprints } from 'lucide-react';
import { useState } from 'react';

/** ECOMM-169: foto del calzado; sin foto (o si no carga), un icono del mismo tamaño. */
export function ShoeThumb({ src, alt, size = 'md' }: { src?: string | null; alt: string; size?: 'sm' | 'md' | 'lg' }) {
    const [failed, setFailed] = useState(false);
    const box = size === 'sm' ? 'size-8' : size === 'lg' ? 'size-16' : 'size-11';
    if (!src || failed) return <span className={`grid ${box} shrink-0 place-items-center rounded-md border bg-muted text-muted-foreground`} role="img" aria-label={`${alt} (sin foto)`}><Footprints className="size-4" aria-hidden="true" /></span>;
    return <img src={`${src}${src.includes('?') ? '&' : '?'}preset=thumb`} alt={alt} loading="lazy" onError={() => setFailed(true)} className={`${box} shrink-0 rounded-md border bg-white object-contain p-0.5`} data-shoe-photo />;
}
