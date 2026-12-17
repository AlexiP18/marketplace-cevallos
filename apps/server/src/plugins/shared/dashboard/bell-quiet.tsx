import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';

import './illustrations.css';

const W = 400;
const H = 210;
const CX = 200;
const TOP = 40;
const ZS = [{ size: 13, x: 246, y: 74 }, { size: 17, x: 262, y: 56 }, { size: 22, x: 282, y: 36 }];
const BELL = `M${CX} ${TOP + 10} C ${CX - 30} ${TOP + 10} ${CX - 46} ${TOP + 34} ${CX - 46} ${TOP + 62} V ${TOP + 86} C ${CX - 46} ${TOP + 96} ${CX - 52} ${TOP + 102} ${CX - 60} ${TOP + 108} H ${CX + 60} C ${CX + 52} ${TOP + 102} ${CX + 46} ${TOP + 96} ${CX + 46} ${TOP + 86} V ${TOP + 62} C ${CX + 46} ${TOP + 34} ${CX + 30} ${TOP + 10} ${CX} ${TOP + 10} Z`;

/**
 * Sin avisos, del estilo «Bell Quiet» de devl.dev (ECOMM-230, la misma idea que la tienda en ECOMM-229): una campana
 * dormida que despierta y suena 500 ms al tocarla, al pasar el cursor o con el foco del teclado. Sin respiración ni
 * «z» en bucle.
 */
export function BellQuiet({ label, className = '' }: { label: string; className?: string }) {
    const uid = useId().replace(/:/g, '');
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
    return <button
        type="button"
        aria-label={label}
        data-bell-quiet={awake ? 'awake' : 'asleep'}
        data-awake={awake}
        data-ringing={awake}
        onClick={poke}
        onFocus={event => event.currentTarget.matches(':focus-visible') && poke()}
        onPointerEnter={event => event.pointerType === 'mouse' && poke()}
        className={`vq-bell relative mx-auto block aspect-[40/21] w-full cursor-pointer rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring ${className}`}
    >
        <svg key={ring} aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${W} ${H}`}>
            <defs>
                <linearGradient id={`${uid}-bell`} x1="0.2" x2="0.8" y1="0" y2="1">
                    <stop offset="0" stopColor="var(--color-amber-300, #fcd34d)" />
                    <stop offset="0.55" stopColor="var(--color-amber-500, #f59e0b)" />
                    <stop offset="1" stopColor="var(--color-amber-700, #b45309)" />
                </linearGradient>
            </defs>
            <ellipse className="fill-foreground/10" cx={CX} cy={TOP + 150} rx={46} ry={6} />
            <g className="fill-none stroke-amber-500" strokeLinecap="round" strokeWidth={3}>
                {[-1, 1].map(side => [0, 1].map(n => <path
                    key={`${side}-${n}`}
                    className="vq-bell-wave"
                    style={{ '--vq-wave-x': `${side * 6}px`, animationDelay: `${50 + n * 100}ms` } as CSSProperties}
                    d={side < 0 ? `M${CX - 70 - n * 12} ${TOP + 40 - n * 6} q -10 ${22 + n * 6} 0 ${44 + n * 12}` : `M${CX + 70 + n * 12} ${TOP + 40 - n * 6} q 10 ${22 + n * 6} 0 ${44 + n * 12}`}
                />))}
            </g>
            <g className="vq-bell-body">
                <circle className="fill-amber-700" cx={CX} cy={TOP + 120} r={11} />
                <circle className="fill-amber-700" cx={CX} cy={TOP + 4} r={8} />
                <path d={BELL} fill={`url(#${uid}-bell)`} />
                <rect className="fill-amber-700" height={14} rx={7} width={136} x={CX - 68} y={TOP + 102} />
                <rect className="fill-white/15" height={3} rx={1.5} width={110} x={CX - 55} y={TOP + 105} />
                <g className="fill-none stroke-white" strokeLinecap="round" strokeWidth={4}>
                    <path className="vq-bell-eye" style={{ opacity: awake ? 0 : 1 }} d={`M${CX - 26} ${TOP + 66} q 8 7 16 0`} />
                    <path className="vq-bell-eye" style={{ opacity: awake ? 0 : 1 }} d={`M${CX + 10} ${TOP + 66} q 8 7 16 0`} />
                </g>
                <g className="vq-bell-eye fill-white" style={{ opacity: awake ? 1 : 0 }}>
                    <circle cx={CX - 18} cy={TOP + 66} r={5.5} />
                    <circle cx={CX + 18} cy={TOP + 66} r={5.5} />
                </g>
            </g>
        </svg>
        {ZS.map((z, index) => <span
            key={z.x}
            aria-hidden="true"
            className="vq-bell-z absolute font-semibold leading-none text-amber-700 dark:text-amber-300"
            style={{ fontSize: z.size, left: `${(z.x / W) * 100}%`, top: `${(z.y / H) * 100}%`, transitionDelay: awake ? '0ms' : `${300 + index * 80}ms` }}
        >z</span>)}
    </button>;
}
