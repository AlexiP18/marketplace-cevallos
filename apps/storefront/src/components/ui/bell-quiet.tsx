'use client';

import {AnimatePresence, m} from 'motion/react';
import {useEffect, useId, useRef, useState} from 'react';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {cn} from '@/lib/utils';

const W = 400;
const H = 210;
const CX = 200;
const TOP = 40;
const ZS = [{size: 13, x: 246, y: 74}, {size: 17, x: 262, y: 56}, {size: 22, x: 282, y: 36}];
const BELL = `M${CX} ${TOP + 10} C ${CX - 30} ${TOP + 10} ${CX - 46} ${TOP + 34} ${CX - 46} ${TOP + 62} V ${TOP + 86} C ${CX - 46} ${TOP + 96} ${CX - 52} ${TOP + 102} ${CX - 60} ${TOP + 108} H ${CX + 60} C ${CX + 52} ${TOP + 102} ${CX + 46} ${TOP + 96} ${CX + 46} ${TOP + 86} V ${TOP + 62} C ${CX + 46} ${TOP + 34} ${CX + 30} ${TOP + 10} ${CX} ${TOP + 10} Z`;
const SWING = {duration: 0.5, ease: 'easeOut' as const, times: [0, 0.14, 0.32, 0.5, 0.68, 0.84, 1]};

/**
 * Sin avisos, del estilo «Bell Quiet» de devl.dev (ECOMM-229): una campana dormida que se despierta y suena al tocarla,
 * al pasar el cursor o con el foco del teclado. El balanceo dura 500 ms; sin la respiración ni las «z» en bucle del
 * original. Con movimiento reducido, solo abre los ojos.
 */
export function BellQuiet({label, className}: {label: string; className?: string}) {
    const uid = useId().replace(/:/g, '');
    const calm = useCalmMotion();
    const [ring, setRing] = useState(0);
    const [awake, setAwake] = useState(false);
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    const poke = () => {
        if (awake) return;
        setRing(count => count + 1);
        setAwake(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setAwake(false), 1500);
    };
    const swinging = ring > 0 && !calm;
    return <button
        type="button"
        aria-label={label}
        data-bell-quiet={awake ? 'awake' : 'asleep'}
        onClick={poke}
        onFocus={event => event.currentTarget.matches(':focus-visible') && poke()}
        onPointerEnter={event => event.pointerType === 'mouse' && poke()}
        className={cn('relative mx-auto block aspect-[40/21] w-full cursor-pointer rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring [--hue-hi:var(--color-amber-300)] [--hue:var(--color-amber-500)] [--hue-deep:var(--color-amber-700)]', className)}
    >
        <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${W} ${H}`}>
            <defs>
                <linearGradient id={`${uid}-bell`} x1="0.2" x2="0.8" y1="0" y2="1">
                    <stop offset="0" stopColor="var(--hue-hi)"/>
                    <stop offset="0.55" stopColor="var(--hue)"/>
                    <stop offset="1" stopColor="var(--hue-deep)"/>
                </linearGradient>
            </defs>
            <ellipse className="fill-foreground/10" cx={CX} cy={TOP + 150} rx={46} ry={6}/>
            <AnimatePresence>
                {awake && !calm && <m.g key={`waves-${ring}`} className="fill-none stroke-(--hue)" exit={{opacity: 0}} strokeLinecap="round" strokeWidth={3}>
                    {[-1, 1].map(side => [0, 1].map(n => <m.path
                        key={`${side}-${n}`}
                        d={side < 0 ? `M${CX - 70 - n * 12} ${TOP + 40 - n * 6} q -10 ${22 + n * 6} 0 ${44 + n * 12}` : `M${CX + 70 + n * 12} ${TOP + 40 - n * 6} q 10 ${22 + n * 6} 0 ${44 + n * 12}`}
                        initial={{opacity: 0}}
                        animate={{opacity: [0, 1, 0], x: [0, side * 6]}}
                        transition={{delay: 0.05 + n * 0.1, duration: 0.4, ease: 'easeOut'}}
                    />))}
                </m.g>}
            </AnimatePresence>
            <m.g key={`swing-${ring}`} animate={swinging ? {rotate: [0, 16, -13, 9, -5, 2, 0]} : {rotate: 0}} style={{originX: `${CX}px`, originY: `${TOP + 2}px`, transformBox: 'view-box'}} transition={SWING}>
                <m.g animate={swinging ? {rotate: [0, -10, 14, -9, 5, -2, 0]} : {rotate: 0}} style={{originX: `${CX}px`, originY: `${TOP + 60}px`, transformBox: 'view-box'}} transition={{...SWING, delay: 0.06}}>
                    <circle className="fill-(--hue-deep)" cx={CX} cy={TOP + 120} r={11}/>
                </m.g>
                <circle className="fill-(--hue-deep)" cx={CX} cy={TOP + 4} r={8}/>
                <path d={BELL} fill={`url(#${uid}-bell)`}/>
                <rect className="fill-(--hue-deep)" height={14} rx={7} width={136} x={CX - 68} y={TOP + 102}/>
                <rect className="fill-white/15" height={3} rx={1.5} width={110} x={CX - 55} y={TOP + 105}/>
                <g className="fill-none stroke-white" strokeLinecap="round" strokeWidth={4}>
                    <m.path initial={false} animate={{opacity: awake ? 0 : 1}} d={`M${CX - 26} ${TOP + 66} q 8 7 16 0`} transition={{duration: 0.12}}/>
                    <m.path initial={false} animate={{opacity: awake ? 0 : 1}} d={`M${CX + 10} ${TOP + 66} q 8 7 16 0`} transition={{duration: 0.12}}/>
                </g>
                <m.g className="fill-white" initial={false} animate={{opacity: awake ? 1 : 0, scaleY: awake ? 1 : 0.3}} style={{originX: '50%', originY: '50%'}} transition={{duration: 0.14, ease: 'easeOut'}}>
                    <circle cx={CX - 18} cy={TOP + 66} r={5.5}/>
                    <circle cx={CX + 18} cy={TOP + 66} r={5.5}/>
                </m.g>
            </m.g>
        </svg>
        {ZS.map((z, index) => <m.span
            key={z.x}
            aria-hidden="true"
            className="absolute font-semibold leading-none text-(--hue-deep) dark:text-(--hue-hi)"
            style={{fontSize: z.size, left: `${(z.x / W) * 100}%`, top: `${(z.y / H) * 100}%`}}
            initial={false}
            animate={awake ? {opacity: 0, y: -6} : {opacity: 1, y: 0}}
            transition={{duration: calm ? 0 : 0.2, delay: awake || calm ? 0 : 0.3 + index * 0.08}}
        >z</m.span>)}
    </button>;
}
