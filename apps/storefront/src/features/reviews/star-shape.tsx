import {cn} from '@/lib/utils';

const POINTS = Array.from({length: 10}, (_, index) => {
    const radius = index % 2 === 0 ? 10 : 4.4;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    return `${(12 + radius * Math.cos(angle)).toFixed(2)},${(12.6 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(' ');

/** La misma estrella para calificar y para leer (ECOMM-213). El contorno distingue la llena de la vacía sin depender del color. */
export function StarShape({filled, className}: {filled: boolean; className?: string}) {
    return <svg viewBox="0 0 24 24" className={cn('size-full', className)} aria-hidden="true">
        <polygon points={POINTS} strokeLinejoin="round" strokeWidth={1.4} className={cn('transition-colors duration-150', filled ? 'fill-amber-400 stroke-amber-700 dark:stroke-amber-300' : 'fill-muted stroke-muted-foreground/70')}/>
    </svg>;
}
