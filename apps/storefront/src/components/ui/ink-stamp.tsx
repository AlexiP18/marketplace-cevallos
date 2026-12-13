'use client';

import {createContext, useCallback, useContext, useEffect, useId, useState, type ReactNode} from 'react';
import {AnimatePresence, m, useAnimate} from 'motion/react';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';

/**
 * Sello de tinta (ECOMM-213, de «Ink Stamp» de devl.dev): golpea el papel cuando cambia `stampKey`. El texto del sello
 * se lee igual con un lector de pantalla; quien lo usa decide si la región es `aria-live`.
 */
export type InkStampTone = 'success' | 'warning' | 'info' | 'transit' | 'destructive';

const TONES: Record<InkStampTone, string> = {
    success: 'text-success',
    warning: 'text-warning',
    info: 'text-info',
    transit: 'text-violet-800 dark:text-violet-300',
    destructive: 'text-destructive',
};
const SLAM = 0.36;
const ShakeContext = createContext<(() => void) | null>(null);

function hash(value: string) {
    let result = 2166136261;
    for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
    return result >>> 0;
}

/** Números repetibles a partir del texto: el mismo sello sale igual en el servidor y en el navegador. */
function random(seed: number) {
    let state = seed || 1;
    return () => {
        state = Math.imul(state ^ (state >>> 15), 2246822507) ^ Math.imul(state ^ (state >>> 13), 3266489909);
        return ((state ^= state >>> 16) >>> 0) / 4294967296;
    };
}

/** Superficie que se sacude con el golpe del sello. */
export function StampSurface({children, className}: {children: ReactNode; className?: string}) {
    const [scope, animate] = useAnimate<HTMLDivElement>();
    const calm = useCalmMotion();
    const shake = useCallback(() => {
        if (calm || !scope.current) return;
        animate(scope.current, {x: [0, -2.5, 2, -1.2, 0.5, 0], y: [0, 2, -1, 0.5, 0, 0]}, {duration: 0.3, ease: 'easeOut'});
    }, [animate, calm, scope]);
    return <ShakeContext.Provider value={shake}><div ref={scope} className={cn('relative', className)}>{children}</div></ShakeContext.Provider>;
}

export interface InkStampProps {
    label: string;
    caption?: string;
    tone?: InkStampTone;
    rotate?: number;
    /** Al cambiar, se estampa de nuevo. */
    stampKey: string;
    /** También golpea al aparecer (en un aviso que se acaba de abrir); por defecto, al cargar ya está estampado. */
    slamOnMount?: boolean;
    className?: string;
}

export function InkStamp({label, caption, tone = 'success', rotate = -5, stampKey, slamOnMount = false, className}: InkStampProps) {
    const shake = useContext(ShakeContext);
    const calm = useCalmMotion();
    const filterBase = `ink-stamp-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
    const [firstKey] = useState(stampKey);
    const impact = useCallback(() => shake?.(), [shake]);
    return (
        <span className={cn('pointer-events-none inline-grid max-w-full select-none p-2', TONES[tone], className)} data-ink-stamp={stampKey}>
            <span className="sr-only">{label}</span>
            <AnimatePresence initial={slamOnMount}>
                <Impression
                    key={stampKey}
                    label={label}
                    caption={caption}
                    rotate={rotate}
                    seed={hash(`${stampKey}${label}`)}
                    filterId={`${filterBase}-${stampKey.replace(/[^a-zA-Z0-9-]/g, '')}`}
                    calm={calm}
                    slams={slamOnMount || stampKey !== firstKey}
                    onImpact={impact}
                />
            </AnimatePresence>
        </span>
    );
}

function Impression({label, caption, rotate, seed, filterId, calm, slams, onImpact}: {
    label: string; caption?: string; rotate: number; seed: number; filterId: string; calm: boolean; slams: boolean; onImpact: () => void;
}) {
    const [shape] = useState(() => {
        const rand = random(seed);
        return {
            tilt: rotate + (rand() - 0.5) * 3,
            specks: Array.from({length: 5}, () => ({
                left: `${(rand() * 100).toFixed(1)}%`,
                top: `${(rand() < 0.5 ? -8 - rand() * 8 : 106 + rand() * 8).toFixed(1)}%`,
                size: Number((1.5 + rand() * 2).toFixed(1)),
            })),
            warp: Math.floor(rand() * 900),
            grain: Math.floor(rand() * 900),
        };
    });
    useEffect(() => {
        if (calm || !slams) return;
        const timer = window.setTimeout(onImpact, SLAM * 1000);
        return () => window.clearTimeout(timer);
    }, [calm, slams, onImpact]);

    const face = (
        <span className="relative block rounded-lg border-[3px] border-current px-4 pt-2 pb-1.5 text-center">
            <span className="absolute inset-[3px] rounded-[3px] border border-current"/>
            <span className={cn('block font-display font-extrabold uppercase leading-tight tracking-[.08em]', label.length <= 11 ? 'text-2xl' : 'text-lg')}>{label}</span>
            {caption && <span className="mt-0.5 block font-mono text-xs font-semibold uppercase leading-tight tracking-[.12em]">{caption}</span>}
        </span>
    );
    return (
        <m.span aria-hidden="true" className="relative col-start-1 row-start-1 block" style={{rotate: shape.tilt}} exit={{opacity: 0, transition: {duration: 0.18}}}>
            <svg className="absolute size-0">
                <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
                    <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves={2} seed={shape.warp} result="warp"/>
                    <feDisplacementMap in="SourceGraphic" in2="warp" scale={2.5} xChannelSelector="R" yChannelSelector="G" result="rough"/>
                    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={1} seed={shape.grain} result="grain"/>
                    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -9 0 0 0 7.2" result="holes"/>
                    <feComposite in="rough" in2="holes" operator="in"/>
                </filter>
            </svg>
            <m.span
                className="relative block"
                style={{filter: `url(#${filterId})`}}
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                transition={calm ? {duration: 0.2} : {duration: 0.04, delay: SLAM}}
            >
                {face}
                {shape.specks.map(speck => <span key={`${speck.left}${speck.top}`} className="absolute rounded-full bg-current" style={{left: speck.left, top: speck.top, width: speck.size, height: speck.size}}/>)}
            </m.span>
            {!calm && slams && <StampBlock/>}
        </m.span>
    );
}

/** El bloque de madera que baja, golpea y se levanta. */
function StampBlock() {
    const times = [0, 0.2, 0.37, 0.52, 0.58, 0.63, 1];
    return (
        <m.span
            className="absolute -inset-1.5 block"
            initial={{opacity: 0, scale: 1.3}}
            animate={{
                opacity: [0, 1, 1, 1, 1, 1, 0],
                scale: [1.3, 1.18, 1.23, 1, 1, 1, 1.14],
                scaleX: [1, 1, 1, 1, 1.035, 1, 1],
                scaleY: [1, 1, 1, 1, 0.95, 1, 1],
                rotate: [-4, -2, -1.5, 0, 0, 0, 1],
            }}
            transition={{duration: 0.7, times, ease: ['easeOut', 'easeInOut', [0.6, 0, 0.9, 0.4], 'easeOut', 'easeOut', [0.23, 1, 0.32, 1]]}}
        >
            <span className="absolute inset-0 rounded-xl bg-[color-mix(in_oklab,currentColor_58%,#171717)] shadow-lg"/>
            <span className="absolute inset-x-1.5 -bottom-[3px] h-1 rounded-b-lg bg-current"/>
            <span className="absolute top-1/2 left-1/2 aspect-square h-[56%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[color-mix(in_oklab,currentColor_40%,#171717)]"/>
        </m.span>
    );
}
