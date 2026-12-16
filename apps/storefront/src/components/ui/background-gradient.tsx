import type {ReactNode} from 'react';
import {cn} from '@/lib/utils';

/**
 * Borde degradado al pasar el cursor o enfocar (ECOMM-231), adaptado de «Background Gradient»: un aro fino y un
 * resplandor difuso detrás del contenido. Solo CSS (`.background-gradient` en globals.css), sin framer-motion: el
 * degradado aparece y se desplaza una vez en 450 ms, sin bucle. Es decorativo; con movimiento reducido solo aparece.
 */
export function BackgroundGradient({children, className}: {children?: ReactNode; className?: string}) {
    return <div className={cn('background-gradient', className)}>{children}</div>;
}
