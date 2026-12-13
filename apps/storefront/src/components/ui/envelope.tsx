'use client';

import {useEffect, useId, useLayoutEffect, useRef, useState} from 'react';
import {animate, m, useInView, useMotionValue, useTransform} from 'motion/react';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';

type Stage = 'sealed' | 'unsealed' | 'open' | 'out';
const ORDER: Stage[] = ['sealed', 'unsealed', 'open', 'out'];
const SW = 400, SH = 300, EX = 50, EY = 124, EW = 300, EH = 172, FLAP_H = 104;
const FLAP = `M10 0 H${EW - 10} Q${EW} 0 ${EW - 6} 6 L${EW / 2 + 16} ${FLAP_H - 6} Q${EW / 2} ${FLAP_H + 4} ${EW / 2 - 16} ${FLAP_H - 6} L6 6 Q0 0 10 0 Z`;

const dwell = (from: Stage, to: Stage) => from === 'unsealed' ? 260 : from === 'open' ? (to === 'out' ? 420 : 400) : 0;

export interface EnvelopeProps {
    /** Texto de la carta. Debe decir lo mismo que la página: el sobre no lleva información que no esté fuera de él. */
    title: string;
    message: string;
    from: string;
    monogram?: string;
    openLabel: string;
    closeLabel: string;
    className?: string;
}

/**
 * Sobre que se abre y saca la carta (ECOMM-213, de «Envelope» de devl.dev). Se abre una sola vez al verse, sin repetirse;
 * después se abre o se guarda al tocarlo. Con movimiento reducido aparece abierto, sin animación.
 */
export function Envelope({title, message, from, monogram = 'C', openLabel, closeLabel, className}: EnvelopeProps) {
    const calm = useCalmMotion();
    const frame = useRef<HTMLButtonElement>(null);
    const inView = useInView(frame, {once: true});
    const [scale, setScale] = useState(1);
    const lining = `lining-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
    const [stage, setStage] = useState<Stage>('sealed');
    const [target, setTarget] = useState<Stage>('sealed');
    const touched = useRef(false);

    useLayoutEffect(() => {
        const element = frame.current;
        if (!element) return;
        const measure = () => setScale(element.offsetWidth / SW);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        if (!inView || touched.current) return;
        const timer = window.setTimeout(() => { if (!touched.current) setTarget('out'); }, calm ? 0 : 900);
        return () => window.clearTimeout(timer);
    }, [inView, calm]);
    useEffect(() => {
        if (stage === target) return;
        const forward = ORDER.indexOf(target) > ORDER.indexOf(stage);
        const next: Stage = forward ? ORDER[ORDER.indexOf(stage) + 1] : stage === 'out' ? 'open' : 'sealed';
        const timer = window.setTimeout(() => setStage(next), calm ? 0 : dwell(stage, next));
        return () => window.clearTimeout(timer);
    }, [stage, target, calm]);

    const flapOpen = stage === 'open' || stage === 'out';
    const flap = useMotionValue(0);
    useEffect(() => {
        const controls = animate(flap, flapOpen ? 180 : 0, calm ? {duration: 0} : {duration: 0.5, ease: [0.65, 0, 0.35, 1]});
        return () => controls.stop();
    }, [flapOpen, calm, flap]);
    const flapZ = useTransform(flap, value => (value > 90 ? 1 : 30));
    const flapShade = useTransform(flap, [0, 90, 180], [0, 0.18, 0]);
    const isOut = target === 'out';
    const instant = {duration: 0};

    return (
        <button
            ref={frame}
            type="button"
            data-envelope={stage}
            aria-label={isOut ? closeLabel : openLabel}
            aria-expanded={isOut}
            onClick={() => { touched.current = true; setTarget(isOut ? 'sealed' : 'out'); }}
            className={cn('relative mx-auto block aspect-[4/3] w-full max-w-[360px] overflow-hidden rounded-xl [--paper-edge:#451a03] [--paper-fold:#fff7ed] [--paper:#ffffff] [--seal-hi:#e49a70] [--seal-lo:#6b2810] [--seal:#a04018]', className)}
        >
            <span aria-hidden="true" className="absolute top-0 left-0 block origin-top-left text-left" style={{width: SW, height: SH, transform: `scale(${scale})`}}>
                <m.span className="absolute inset-0 block" initial={false} animate={{y: flapOpen ? 0 : -52}} transition={calm ? instant : {type: 'spring', stiffness: 170, damping: 24}}>
                    <span className="absolute block rounded-[50%] bg-foreground/15 blur-lg" style={{height: 18, left: EX + 20, top: EY + EH - 6, width: EW - 40}}/>
                    <span className="absolute block" style={{height: EH, left: EX, perspective: 900, top: EY, width: EW}}>
                        <span className="absolute inset-0 block overflow-hidden rounded-[10px] bg-(--seal)">
                            <span className="absolute inset-0 bg-[repeating-linear-gradient(135deg,rgb(255_255_255/0.2)_0_3px,transparent_3px_10px)]"/>
                        </span>
                        <m.span
                            className="absolute z-10 flex flex-col rounded-[6px] bg-white px-5 pt-4 pb-3 text-neutral-900 shadow-[0_1px_2px_rgb(0_0_0/0.12),0_6px_16px_-6px_rgb(0_0_0/0.2)]"
                            style={{height: 156, left: 14, top: 8, width: EW - 28}}
                            initial={false}
                            animate={{y: stage === 'out' ? -128 : 0}}
                            transition={calm ? instant : stage === 'out' ? {type: 'spring', stiffness: 170, damping: 22, mass: 0.9} : {duration: 0.42, ease: [0.65, 0, 0.35, 1]}}
                        >
                            <span className="text-[17px] font-semibold leading-tight tracking-tight">{title}</span>
                            <span className="mt-1.5 line-clamp-4 text-[13.5px] leading-snug text-neutral-600">{message}</span>
                            <span className="mt-auto text-[13px] font-medium text-neutral-700 italic">{from}</span>
                        </m.span>
                        <svg className="absolute inset-0 z-20 overflow-visible" viewBox={`0 0 ${EW} ${EH}`}>
                            <path className="fill-(--paper-fold) stroke-(--paper-edge)" strokeOpacity={0.14} d={`M0 10 Q0 0 10 0 L${EW / 2} ${FLAP_H - 8} L${EW - 10} 0 Q${EW} 0 ${EW} 10 V${EH - 10} Q${EW} ${EH} ${EW - 10} ${EH} H10 Q0 ${EH} 0 ${EH - 10} Z`}/>
                            <path className="fill-(--paper) stroke-(--paper-edge)" strokeOpacity={0.14} d={`M0 ${EH - 10} L${EW / 2 - 14} ${EH / 2 + 18} Q${EW / 2} ${EH / 2 + 8} ${EW / 2 + 14} ${EH / 2 + 18} L${EW} ${EH - 10} Q${EW} ${EH} ${EW - 10} ${EH} H10 Q0 ${EH} 0 ${EH - 10} Z`}/>
                        </svg>
                        <m.span className="absolute inset-x-0 top-0 block origin-top [transform-style:preserve-3d]" style={{height: FLAP_H + 4, rotateX: flap, zIndex: flapZ}}>
                            <svg className="absolute inset-0 overflow-visible drop-shadow-[0_2px_3px_rgb(0_0_0/0.08)] [backface-visibility:hidden]" viewBox={`0 0 ${EW} ${FLAP_H + 4}`}>
                                <path className="fill-(--paper) stroke-(--paper-edge)" strokeOpacity={0.16} d={FLAP}/>
                                <m.path className="fill-black" d={FLAP} style={{fillOpacity: flapShade}}/>
                            </svg>
                            <svg className="absolute inset-0 overflow-visible [backface-visibility:hidden] [transform:rotateX(180deg)]" viewBox={`0 0 ${EW} ${FLAP_H + 4}`}>
                                <defs>
                                    <pattern id={lining} width="10" height="10" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
                                        <rect className="fill-(--seal)" width="10" height="10"/><rect fill="white" fillOpacity={0.2} width="3" height="10"/>
                                    </pattern>
                                </defs>
                                <g transform={`scale(1 -1) translate(0 ${-(FLAP_H + 4)})`}>
                                    <path className="fill-(--paper) stroke-(--paper-edge)" strokeOpacity={0.16} d={FLAP}/>
                                    <path fill={`url(#${lining})`} d={`M18 6 H${EW - 18} L${EW / 2 + 12} ${FLAP_H - 14} Q${EW / 2} ${FLAP_H - 6} ${EW / 2 - 12} ${FLAP_H - 14} Z`}/>
                                </g>
                            </svg>
                        </m.span>
                        <m.span
                            className="absolute z-40 block size-[52px]"
                            style={{left: EW / 2 - 26, top: FLAP_H - 36}}
                            initial={false}
                            animate={stage === 'sealed' ? {opacity: 1, scale: 1, rotate: 0, y: 0} : {opacity: 0, scale: calm ? 1 : 1.3, rotate: calm ? 0 : -14, y: calm ? 0 : -10}}
                            transition={calm ? instant : stage === 'sealed' ? {type: 'spring', stiffness: 520, damping: 22, mass: 0.7, delay: 0.42} : {duration: 0.26}}
                        >
                            <svg className="size-full overflow-visible drop-shadow-[0_2px_2px_rgb(0_0_0/0.25)]" viewBox="0 0 46 46">
                                <path className="fill-(--seal)" d="M23 1.5c3 0 4.2 2.4 6.6 3.2 2.6.8 5-.7 7 1 2 1.8 1.2 4.3 2.4 6.6 1.2 2.4 3.9 3.4 3.9 6.2 0 2.9-2.4 4-3 6.6-.6 2.7 1.1 4.9-.5 7.1-1.7 2.3-4.4 1.6-6.7 3-2.3 1.4-3 4.2-5.8 4.6-2.8.4-4.2-2-6.8-2.6-2.7-.6-5 1-7.1-.7-2.1-1.8-1.3-4.5-2.6-6.8C9.1 28 6.2 27 5.9 24.2c-.3-2.8 2.2-4.1 2.7-6.8.5-2.6-1.2-5 .4-7.2 1.7-2.2 4.4-1.4 6.8-2.8C18.2 6 19.9 1.5 23 1.5Z"/>
                                <circle className="fill-none stroke-(--seal-lo)" cx="23" cy="23" r="12.5" strokeOpacity={0.5} strokeWidth="1.5"/>
                                <circle className="fill-(--seal-hi)" cx="18" cy="16" opacity={0.35} r="5"/>
                                <text className="fill-white font-semibold" dominantBaseline="central" fontSize="16" textAnchor="middle" x="23" y="23.5">{monogram}</text>
                            </svg>
                        </m.span>
                    </span>
                </m.span>
            </span>
        </button>
    );
}
