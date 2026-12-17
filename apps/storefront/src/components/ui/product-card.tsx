import type {ReactNode} from 'react';
import {Ban, Check, ImageOff, TriangleAlert} from 'lucide-react';
import {cn} from '@/lib/utils';

/**
 * Piezas del estilo «Product Card» (ECOMM-231), adaptadas a la tienda: superficie con sombra suave, foto con un borde
 * fino para que las fotos claras no se mezclen con la tarjeta y la disponibilidad con ícono y texto (nunca solo
 * color). ECOMM-233 suma el aviso de pocas unidades y los selectores de opción del panel «Elegir talla». Sin
 * calificación ni comparar: la tienda no tiene esos datos.
 */
export const productCardSurface = 'relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl bg-card text-card-foreground shadow-sm ring-1 ring-border';

export function ProductCardMedia({children, className}: {children?: ReactNode; className?: string}) {
    return <span className={cn('relative block overflow-hidden bg-white', className)}>
        {children ?? <span className="absolute inset-0 grid place-items-center text-slate-500"><ImageOff className="size-5" aria-hidden="true"/></span>}
        {/* Borde fino sobre la foto, del mismo radio que su contenedor. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]"/>
    </span>;
}

export type ProductCardStockStatus = 'in-stock' | 'low-stock' | 'out-of-stock';

const STOCK_STYLE: Record<ProductCardStockStatus, {icon: typeof Check; className: string}> = {
    'in-stock': {icon: Check, className: 'text-emerald-700 dark:text-emerald-400'},
    'low-stock': {icon: TriangleAlert, className: 'text-amber-700 dark:text-amber-400'},
    'out-of-stock': {icon: Ban, className: 'text-muted-foreground'},
};

export function ProductCardStock({status, label}: {status: ProductCardStockStatus; label: string}) {
    const {icon: Icon, className} = STOCK_STYLE[status];
    return <p className={cn('inline-flex items-center gap-1 text-xs font-medium', className)} data-stock={status}>
        <Icon className="size-3.5 shrink-0" aria-hidden="true"/>{label}
    </p>;
}

export interface ProductOptionChoice {
    value: string;
    label: string;
    /** `false` la deja visible, tachada y sin poder elegirse. */
    available: boolean;
}

/**
 * Una característica (talla, color…) como grupo de radios reales: las flechas recorren las opciones, el tabulador
 * entra y sale del grupo. La opción elegida se marca con borde grueso y fondo, y su nombre se repite en la leyenda,
 * así no depende solo del color. 32 px con mouse y 44 px en pantallas táctiles.
 */
export function ProductOptionChips({legend, name, options, value, onChange, unavailableLabel}: {
    legend: string;
    name: string;
    options: ProductOptionChoice[];
    value?: string;
    onChange: (value: string) => void;
    /** «{opción}, agotada», para el lector de pantalla. */
    unavailableLabel: (option: string) => string;
}) {
    const current = options.find(option => option.value === value);
    return <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-xs text-muted-foreground">
            {legend}{current && <span className="font-medium text-foreground">: {current.label}</span>}
        </legend>
        <div className="flex flex-wrap gap-2">
            {options.map(option => <label key={option.value} className={cn(
                'relative inline-flex h-8 min-w-10 select-none items-center justify-center rounded-md px-2 text-sm tabular-nums pointer-coarse:h-11 pointer-coarse:min-w-11',
                'shadow-[inset_0_0_0_1px_var(--color-border)] transition-[box-shadow,background-color] duration-150 hover:shadow-[inset_0_0_0_1px_var(--color-muted-foreground)]',
                'has-[:checked]:bg-primary/10 has-[:checked]:font-semibold has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-primary)]',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                !option.available && 'text-muted-foreground line-through hover:shadow-[inset_0_0_0_1px_var(--color-border)]',
            )}>
                <input type="radio" name={name} value={option.value} checked={option.value === value} disabled={!option.available}
                       onChange={() => onChange(option.value)} aria-label={option.available ? option.label : unavailableLabel(option.label)}
                       className="absolute inset-0 size-full cursor-pointer appearance-none rounded-[inherit] outline-none disabled:cursor-not-allowed"/>
                <span aria-hidden="true" className="pointer-events-none">{option.label}</span>
            </label>)}
        </div>
    </fieldset>;
}
