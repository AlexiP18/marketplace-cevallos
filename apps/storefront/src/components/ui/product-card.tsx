import type {ReactNode} from 'react';
import {Ban, Check, ImageOff} from 'lucide-react';
import {cn} from '@/lib/utils';

/**
 * Piezas del estilo «Product Card» (ECOMM-231), adaptadas a la tienda: superficie con sombra suave, foto con un borde
 * fino para que las fotos claras no se mezclen con la tarjeta y la disponibilidad con ícono y texto (nunca solo
 * color). Sin calificación, comparar ni selector de tallas: el buscador no trae esos datos y la talla se elige en la
 * ficha.
 */
export const productCardSurface = 'relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl bg-card text-card-foreground shadow-sm ring-1 ring-border';

export function ProductCardMedia({children, className}: {children?: ReactNode; className?: string}) {
    return <span className={cn('relative block overflow-hidden bg-white', className)}>
        {children ?? <span className="absolute inset-0 grid place-items-center text-slate-500"><ImageOff className="size-5" aria-hidden="true"/></span>}
        {/* Borde fino sobre la foto, del mismo radio que su contenedor. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]"/>
    </span>;
}

export function ProductCardStock({inStock, label}: {inStock: boolean; label: string}) {
    const Icon = inStock ? Check : Ban;
    return <p className={cn('inline-flex items-center gap-1 text-xs font-medium', inStock ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground')}>
        <Icon className="size-3.5 shrink-0" aria-hidden="true"/>{label}
    </p>;
}
