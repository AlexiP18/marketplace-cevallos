import type {CSSProperties, ReactNode} from 'react';
import {cn} from '@/lib/utils';

/**
 * Papel de recibo (ECOMM-213, de «Tool Receipt» de devl.dev): borde inferior dentado, líneas de puntos y código de
 * barras decorativo. Solo presentación: los montos llegan ya calculados por el servidor.
 */
const OUTLINE: CSSProperties = {
    filter: 'drop-shadow(0 0 .5px color-mix(in oklab, var(--foreground) 45%, transparent)) drop-shadow(0 2px 4px color-mix(in oklab, var(--foreground) 10%, transparent))',
};
const PAPER: CSSProperties = {
    mask: 'linear-gradient(black, black) top / 100% calc(100% - 6px) no-repeat, conic-gradient(from -45deg at 50% 100%, black 90deg, transparent 0) bottom / 12px 6px repeat-x',
};

export function Receipt({children, className}: {children: ReactNode; className?: string}) {
    return (
        <div style={OUTLINE} data-receipt>
            <div style={PAPER} className={cn('bg-card px-4 pt-5 pb-7 text-card-foreground sm:px-5', className)}>{children}</div>
        </div>
    );
}

export function ReceiptRule({double}: {double?: boolean}) {
    return <div aria-hidden="true" className={cn('border-foreground/25', double ? 'h-[3px] border-y' : 'border-t border-dashed')}/>;
}

/** Concepto y monto unidos por una línea de puntos; un concepto largo baja a otra línea en lugar de cortarse. */
export function ReceiptRow({label, value, strong, className}: {label: ReactNode; value: ReactNode; strong?: boolean; className?: string}) {
    return (
        <div className={cn('flex items-end gap-2 text-sm', className)}>
            <span className={cn('min-w-0 break-words', strong ? 'font-semibold' : 'text-muted-foreground')}>{label}</span>
            <span aria-hidden="true" className="mb-1 min-w-4 flex-1 border-b border-dotted border-foreground/35"/>
            <span className={cn('shrink-0 text-right font-mono tabular-nums', strong && 'font-semibold')}>{value}</span>
        </div>
    );
}

/** Barras a partir del código del pedido. No es un código escaneable: el código va escrito al lado. */
export function ReceiptBarcode({code, className}: {code: string; className?: string}) {
    let hash = 2166136261;
    const bars = Array.from({length: 44}, (_, index) => {
        hash ^= (code.charCodeAt(index % Math.max(1, code.length)) || 0) + index;
        hash = Math.imul(hash, 16777619) >>> 0;
        return (hash % 3) + 1;
    });
    return (
        <div className={cn('flex flex-wrap items-end justify-between gap-x-4 gap-y-2', className)}>
            <span aria-hidden="true" className="flex h-7 items-stretch gap-[1.5px] opacity-80">
                {bars.map((width, index) => <span key={index} className="bg-foreground" style={{width}}/>)}
            </span>
            <span className="break-all font-mono text-xs text-muted-foreground">{code}</span>
        </div>
    );
}
