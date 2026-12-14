'use client';

import {useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode} from 'react';
import {LazyMotion, domMax, m, type PanInfo} from 'motion/react';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {dragStep, stackOffset, stackPose, stepIndex} from './vertical-image-stack-model.mjs';

export interface VerticalImageStackItem {
    id: string;
    /** Nombre del punto que lleva a esta tarjeta. */
    label: string;
    /** Contenido de la tarjeta. Los enlaces llevan `tabIndex={-1}` y `draggable={false}`: la pila queda fuera del foco. */
    content: ReactNode;
}

const COARSE = '(pointer: coarse)';
function subscribe(listener: () => void) {
    const media = window.matchMedia(COARSE);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
}

/**
 * Pila vertical de tarjetas (ECOMM-215, de «Vertical Image Stack» de 21st.dev). Quien la usa guarda cuál va al frente y
 * pone los botones de anterior y siguiente; aquí están el arrastre y los puntos.
 *
 * La rueda del ratón no cambia de tarjeta: la pila es un bloque de la página y no debe frenar su desplazamiento. Por lo
 * mismo, con el dedo se desliza a los lados, y con el ratón se arrastra hacia arriba o hacia abajo.
 */
export function VerticalImageStack({items, index, onIndexChange, dotsLabel, overlay, className}: {
    items: VerticalImageStackItem[]; index: number; onIndexChange: (index: number) => void; dotsLabel: string;
    /** Control sobre la tarjeta del frente, alcanzable con el teclado. */
    overlay?: ReactNode; className?: string;
}) {
    const calm = useCalmMotion();
    const axis = useSyncExternalStore(subscribe, () => window.matchMedia(COARSE).matches, () => false) ? 'x' : 'y';
    const dragged = useRef(false);
    const dots = useRef<HTMLDivElement>(null);

    const finishDrag = (_: unknown, info: PanInfo) => {
        const step = dragStep(info.offset[axis], info.velocity[axis]);
        if (step) onIndexChange(stepIndex(index, step, items.length));
    };
    const onDotsKey = (event: KeyboardEvent<HTMLDivElement>) => {
        const next = {
            ArrowDown: stepIndex(index, 1, items.length), ArrowRight: stepIndex(index, 1, items.length),
            ArrowUp: stepIndex(index, -1, items.length), ArrowLeft: stepIndex(index, -1, items.length),
            Home: 0, End: items.length - 1,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        onIndexChange(next);
        dots.current?.querySelectorAll('button')[next]?.focus();
    };

    return (
        <div className={cn('relative flex items-center justify-center', className)} data-image-stack={index}>
            <LazyMotion features={domMax}>
                <div className="relative flex h-full min-w-0 flex-1 items-center justify-center overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_9%,black_91%,transparent)]" style={{perspective: 1200}}>
                    {/* Repite a la vista lo que ya dicen el texto y los controles de quien la usa. */}
                    <div aria-hidden="true" className="contents">
                        {items.map((item, position) => {
                            const offset = stackOffset(position, index, items.length);
                            const front = offset === 0, {zIndex, veil, ...pose} = stackPose(offset);
                            return (
                                <m.div
                                    key={item.id}
                                    data-stack-offset={offset}
                                    className={cn('absolute aspect-[14/15] w-[min(20rem,84%)] select-none', front ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer', Math.abs(offset) > 2 && 'pointer-events-none')}
                                    style={{zIndex}}
                                    initial={false}
                                    animate={{...pose, x: 0}}
                                    transition={calm ? {duration: 0} : {type: 'spring', stiffness: 300, damping: 30}}
                                    drag={front ? axis : false}
                                    dragConstraints={{top: 0, bottom: 0, left: 0, right: 0}}
                                    dragElastic={0.2}
                                    onPointerDown={() => { dragged.current = false; }}
                                    onDragStart={() => { dragged.current = true; }}
                                    onDragEnd={finishDrag}
                                    onClickCapture={event => {
                                        // Soltar un arrastre no abre el enlace; una tarjeta vecina pasa al frente.
                                        if (front && !dragged.current) return;
                                        event.preventDefault();
                                        event.stopPropagation();
                                        if (!front) onIndexChange(position);
                                    }}
                                >
                                    <div className={cn('relative size-full overflow-hidden rounded-2xl border bg-white', front ? 'shadow-xl shadow-foreground/15' : 'shadow-md shadow-foreground/10')}>
                                        {item.content}
                                        <div className="pointer-events-none absolute inset-0 bg-background transition-opacity duration-300 motion-reduce:transition-none" style={{opacity: veil}}/>
                                    </div>
                                </m.div>
                            );
                        })}
                    </div>
                    {overlay && <div className="pointer-events-none absolute z-10 aspect-[14/15] w-[min(20rem,84%)] *:pointer-events-auto">{overlay}</div>}
                </div>
            </LazyMotion>
            <div ref={dots} role="group" aria-label={dotsLabel} onKeyDown={onDotsKey} className="flex shrink-0 flex-col">
                {items.map((item, position) => {
                    const current = position === index;
                    return <button key={item.id} type="button" aria-label={item.label} aria-current={current || undefined} tabIndex={current ? 0 : -1}
                                   onClick={() => onIndexChange(position)} className="group grid size-6 place-items-center rounded-sm">
                        <span className={cn('w-2 rounded-full transition-[height,background-color] duration-200 motion-reduce:transition-none', current ? 'h-5 bg-primary' : 'h-2 bg-muted-foreground/70 group-hover:bg-foreground')}/>
                    </button>;
                })}
            </div>
        </div>
    );
}
