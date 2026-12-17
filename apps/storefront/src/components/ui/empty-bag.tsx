'use client';

import {m} from 'motion/react';
import {type ReactNode, useId, useState} from 'react';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {cn} from '@/lib/utils';

const TOP = 30;
const FLOOR = 196;
const TAG_X = 236;
// Bolsa vacía: el borde superior cae hacia el centro, como en el estado «sagging» del original.
const FRONT = `M146 90 Q170 104 199 95 Q226 86 254 92 Q248 136 264 ${FLOOR - 7} Q264 ${FLOOR} 257 ${FLOOR} L143 ${FLOOR} Q136 ${FLOOR} 136 ${FLOOR - 7} Q152 136 146 90 Z`;
const RIM = 'M146 90 Q170 104 199 95 Q226 86 254 92 L254 104 Q226 98 199 107 Q170 116 146 102 Z';
const BACK = 'M150 100 Q200 104 250 98 L250 150 L150 150 Z';
const HANDLE_FRONT = 'M176 111.6 C140 77.6 192 77.6 224 104.2';
const HANDLE_BACK = 'M182 106 C204 82 244 82 218 106';

/**
 * Carrito vacío, del estilo «Empty Bag» de devl.dev (ECOMM-229): una bolsa caída que levanta la vista cuando el cursor
 * o el foco llegan a ella o a la acción (`action` recibe `peek` para conectarlo). Al pasar baja una etiqueta con un
 * zapato. Solo el estado vacío: con pares, el carrito lateral ya muestra la lista. Sin el suspiro en bucle del original.
 */
export function EmptyBag({title, description, imageLabel, action, className}: {
    title: string;
    description: string;
    imageLabel: string;
    action: (peek: (on: boolean) => void) => ReactNode;
    className?: string;
}) {
    const uid = useId().replace(/:/g, '');
    const calm = useCalmMotion();
    const [looking, setLooking] = useState(false);
    return <div className={cn('relative w-full max-w-[420px] text-center [--hue-hi:var(--color-orange-300)] [--hue:var(--color-orange-500)] [--hue-deep:var(--color-orange-700)]', className)} data-empty-bag>
        <div
            role="img"
            aria-label={imageLabel}
            className="relative mx-auto aspect-[400/175] w-full max-w-[320px]"
            onPointerEnter={event => event.pointerType === 'mouse' && setLooking(true)}
            onPointerLeave={() => setLooking(false)}
        >
            <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox={`0 ${TOP} 400 175`}>
                <defs>
                    <linearGradient id={`${uid}-bag`} x1="0" x2="1" y1="0" y2="0.3">
                        <stop offset="0" stopColor="var(--hue-hi)"/>
                        <stop offset="0.35" stopColor="var(--hue)"/>
                        <stop offset="1" stopColor="var(--hue-deep)"/>
                    </linearGradient>
                </defs>
                <ellipse className="fill-foreground/10" cx={200} cy={FLOOR + 2} rx={58} ry={5}/>
                <path className="fill-none stroke-(--hue-deep)" d={HANDLE_BACK} strokeLinecap="round" strokeOpacity={0.8} strokeWidth={5}/>
                <path className="fill-(--hue-deep)" d={BACK}/>
                <m.g
                    initial={false}
                    animate={looking ? {opacity: 1, y: 0, rotate: calm ? 0 : [0, -7, 5, 0]} : {opacity: 0, y: calm ? 0 : -90, rotate: 0}}
                    style={{originX: `${TAG_X}px`, originY: '-60px', transformBox: 'view-box'}}
                    transition={calm ? {duration: 0.15} : looking ? {y: {type: 'spring', stiffness: 220, damping: 20}, opacity: {duration: 0.15}, rotate: {duration: 0.45, ease: 'easeOut'}} : {duration: 0.22, ease: [0.23, 1, 0.32, 1]}}
                >
                    <path className="stroke-foreground/30" d={`M${TAG_X} -60 V64`} strokeWidth={1.2}/>
                    <g transform={`translate(${TAG_X} 64) rotate(8)`}>
                        <path className="fill-card stroke-foreground/25" d="M-12 6 L0 -6 L12 6 V38 Q12 42 8 42 H-8 Q-12 42 -12 38 Z" strokeWidth={1.2}/>
                        <circle className="fill-none stroke-foreground/30" r={2.4} strokeWidth={1.2}/>
                        {/* Un zapato en la etiqueta. */}
                        <path className="fill-(--hue-deep)" d="M-8 30 V20 Q-5 19 -3 23 L4 25 Q8 26 8 30 Z"/>
                        <path className="fill-foreground/40" d="M-8 30 H8 V32 H-8 Z"/>
                    </g>
                </m.g>
                <path d={FRONT} fill={`url(#${uid}-bag)`}/>
                <path className="fill-white/15" d={RIM}/>
                <g className="stroke-black/10" strokeLinecap="round" strokeWidth={1.5}>
                    <path d={`M158 118 L150 ${FLOOR - 4}`}/>
                    <path d={`M242 118 L250 ${FLOOR - 4}`}/>
                </g>
                <path className="fill-none stroke-(--hue-deep)" d={HANDLE_FRONT} strokeLinecap="round" strokeWidth={5}/>
                <circle className="fill-white/70" cx={176} cy={111.6} r={3}/>
                <circle className="fill-white/70" cx={224} cy={104.2} r={3}/>
                <g className="fill-none stroke-white" strokeLinecap="round" strokeWidth={3.5}>
                    <m.g initial={false} animate={looking ? {x: 3, y: -3} : {x: 0, y: 0}} transition={calm ? {duration: 0} : {type: 'spring', stiffness: 300, damping: 24}}>
                        <circle className="fill-white stroke-none" cx={182} cy={150} r={4.5}/>
                        <circle className="fill-white stroke-none" cx={218} cy={150} r={4.5}/>
                    </m.g>
                    <m.g initial={false} animate={{y: looking ? -4 : 0}} strokeWidth={3} transition={{duration: calm ? 0 : 0.2, ease: 'easeOut'}}>
                        <path d="M172 140 L188 135"/>
                        <path d="M212 135 L228 140"/>
                    </m.g>
                    <m.path initial={false} animate={{opacity: looking ? 0 : 1}} d="M193 168 q7 -5 14 0" transition={{duration: 0.15}}/>
                    <m.circle initial={false} animate={{opacity: looking ? 1 : 0}} cx={200} cy={167} r={3} strokeWidth={2.5} transition={{duration: 0.15}}/>
                </g>
            </svg>
        </div>
        <p className="mt-3 text-balance font-semibold">{title}</p>
        <p className="mx-auto mt-1 max-w-[34ch] text-pretty text-sm text-muted-foreground">{description}</p>
        <div className="mt-4 flex justify-center">{action(setLooking)}</div>
    </div>;
}
