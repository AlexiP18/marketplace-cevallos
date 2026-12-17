'use client';

import {PauseIcon, PlayIcon} from 'lucide-react';
import {motion, useAnimationFrame, useMotionValue, useReducedMotion} from 'motion/react';
import {type PointerEvent, useEffect, useRef, useState} from 'react';
import {cn} from '@/lib/utils';
import {Link} from '@/platform/i18n/navigation';

export interface TickerLogo {
    name: string;
    href: string;
    /** Logo del taller; sin logo se muestran sus iniciales. */
    logo: string | null;
    /** ECOMM-244: fondo de la página del taller (CSS o foto) detrás de su logo. */
    background?: string | null;
    backgroundImage?: string | null;
    /** Lema o dirección del taller. */
    detail?: string | null;
    /** «12 modelos», ya traducido. */
    models?: string | null;
    /** «desde $25,00», ya traducido. */
    from?: string | null;
}

export interface WordmarkTickerProps {
    logos: TickerLogo[];
    title: string;
    labels: {pause: string; play: string};
    rows?: number;
    speed?: number;
    className?: string;
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();

/**
 * ECOMM-244: tarjeta de un taller. El logo va grande y centrado sobre el fondo de su página, con una copia difuminada
 * detrás; abajo, el nombre, el lema o la dirección, los modelos publicados y el precio desde.
 */
function TickerCard({logo, focusable}: {logo: TickerLogo; focusable: boolean}) {
    return <Link
        href={logo.href}
        tabIndex={focusable ? undefined : -1}
        draggable={false}
        className="wordmark-link flex w-60 flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-sm transition-[border-color,box-shadow] duration-200 ease-out hover:border-primary hover:shadow-md sm:w-64"
        data-ticker-card
    >
        <span aria-hidden="true" className="relative isolate block h-28 overflow-hidden bg-gradient-to-br from-[#F3E4D8] to-[#E7CDB8] dark:from-[#2A1F1A] dark:to-[#3A2A22]"
              style={logo.background ? {background: logo.background} : undefined}>
            {logo.backgroundImage && <img src={logo.backgroundImage} alt="" draggable={false} className="absolute inset-0 -z-20 size-full object-cover"/>}
            {logo.logo && <img src={logo.logo} alt="" draggable={false} className="absolute left-1/2 top-1/2 -z-10 size-48 -translate-x-1/2 -translate-y-1/2 object-contain opacity-25 blur-md"/>}
            <span className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center overflow-hidden rounded-2xl bg-white p-1.5 text-lg font-bold text-[#843210] shadow-lg ring-1 ring-black/5">
                {logo.logo ? <img src={logo.logo} alt="" draggable={false} className="size-full object-contain"/> : initials(logo.name)}
            </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 p-3">
            <span className="truncate text-sm font-semibold text-foreground">{logo.name}</span>
            {logo.detail && <span className="truncate text-xs text-muted-foreground">{logo.detail}</span>}
            {(logo.models || logo.from) && <span className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                {logo.models && <span className="font-medium tabular-nums text-foreground">{logo.models}</span>}
                {logo.from && <span className="truncate text-muted-foreground">{logo.from}</span>}
            </span>}
        </span>
    </Link>;
}

function TickerRow({logos, speed, reverse, paused}: {logos: TickerLogo[]; speed: number; reverse: boolean; paused: boolean}) {
    const reduce = useReducedMotion();
    const containerRef = useRef<HTMLDivElement>(null);
    const copyRef = useRef<HTMLUListElement>(null);
    const [copyWidth, setCopyWidth] = useState(0);
    const [copies, setCopies] = useState(2);
    const x = useMotionValue(0);
    const velocity = useRef(0);
    const hovered = useRef(false);
    const focused = useRef(false);
    const moved = useRef(0);
    const drag = useRef<{active: boolean; lastX: number; lastT: number; v: number} | null>(null);

    useEffect(() => {
        const container = containerRef.current;
        const copy = copyRef.current;
        if (!container || !copy) return;
        const measure = () => {
            const width = copy.offsetWidth;
            setCopyWidth(width);
            if (width > 0) setCopies(Math.max(2, Math.ceil(container.offsetWidth / width) + 1));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(container);
        observer.observe(copy);
        return () => observer.disconnect();
    }, []);

    const wrap = (value: number) => (copyWidth ? ((value % copyWidth) - copyWidth) % copyWidth : value);

    useAnimationFrame((_, delta) => {
        if (!copyWidth || drag.current?.active) return;
        const dt = Math.min(delta, 50) / 1000;
        const cruise = reverse ? speed : -speed;
        const target = hovered.current || focused.current || paused || reduce ? 0 : cruise;
        const gap = Math.abs(velocity.current - target);
        const rate = gap > speed * 3 ? 2.2 : hovered.current ? 5 : 1.6;
        velocity.current += (target - velocity.current) * (1 - Math.exp(-rate * dt));
        if (target === 0 && Math.abs(velocity.current) < 0.5) {
            velocity.current = 0;
            return;
        }
        x.set(wrap(x.get() + velocity.current * dt));
    });

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        moved.current = 0;
        drag.current = {active: true, lastX: event.clientX, lastT: event.timeStamp, v: 0};
        velocity.current = 0;
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d?.active) return;
        const dx = event.clientX - d.lastX;
        moved.current += Math.abs(dx);
        // La captura empieza al arrastrar, así un clic sin arrastre sigue abriendo el enlace.
        if (moved.current > 4 && !event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
        const dt = Math.max(1, event.timeStamp - d.lastT);
        d.v = d.v * 0.5 + (dx / dt) * 1000 * 0.5;
        d.lastX = event.clientX;
        d.lastT = event.timeStamp;
        x.set(wrap(x.get() + dx));
    };
    const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d?.active) return;
        const idle = event.timeStamp - d.lastT > 90;
        velocity.current = idle ? 0 : Math.max(-4000, Math.min(4000, d.v));
        drag.current = null;
    };

    return <div
        ref={containerRef}
        className="relative cursor-grab touch-pan-y select-none overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerEnter={event => { if (event.pointerType === 'mouse') hovered.current = true; }}
        onPointerLeave={() => { hovered.current = false; }}
        // Tras arrastrar, el clic no abre el taller.
        onClickCapture={event => { if (moved.current > 4) { event.preventDefault(); event.stopPropagation(); } }}
        // Con el foco en un logo la cinta se detiene y el logo enfocado se trae a la vista.
        onFocus={event => {
            focused.current = true;
            const container = containerRef.current;
            const item = (event.target as HTMLElement).getBoundingClientRect();
            const box = container?.getBoundingClientRect();
            if (box && (item.left < box.left + 24 || item.right > box.right - 24)) x.set(wrap(x.get() + (box.left + box.width / 2 - (item.left + item.width / 2))));
        }}
        onBlur={() => { focused.current = false; }}
    >
        <motion.div className="flex w-max" style={{x}}>
            {Array.from({length: copies}, (_, copy) => {
                const items = logos.map(logo => <li key={logo.href} className="flex">
                    <TickerCard logo={logo} focusable={copy === 0}/>
                </li>);
                return copy === 0
                    ? <ul key="main" ref={copyRef} className="flex shrink-0 items-stretch gap-4 pe-4 sm:gap-5 sm:pe-5">{items}</ul>
                    : <ul key={copy} aria-hidden="true" className="flex shrink-0 items-stretch gap-4 pe-4 sm:gap-5 sm:pe-5">{items}</ul>;
            })}
        </motion.div>
    </div>;
}

/**
 * ECOMM-227: cinta de logos, del estilo «Wordmark Ticker» de devl.dev, con los talleres del marketplace. ECOMM-244: cada
 * taller es una tarjeta con su logo, su fondo y sus cifras. Se frena bajo
 * el cursor o con el foco, se lanza al arrastrarla y se pausa con el botón. Cada logo abre su taller; tras un arrastre,
 * el clic no navega. Las copias que completan la vuelta no se anuncian ni reciben el foco.
 */
export function WordmarkTicker({logos, title, labels, rows = 1, speed = 40, className}: WordmarkTickerProps) {
    const [paused, setPaused] = useState(false);
    const rowCount = Math.max(1, Math.min(rows, logos.length));
    const split = Array.from({length: rowCount}, (_, r) => logos.filter((_, i) => i % rowCount === r));
    return <section aria-label={title} className={cn('mx-auto w-full', className)} data-wordmark-ticker>
        <div className="relative mb-2 flex min-h-11 items-center justify-center gap-3 px-12">
            <span aria-hidden="true" className="h-px w-8 shrink bg-gradient-to-r from-transparent to-border sm:w-24"/>
            <h2 className="text-center text-sm font-medium text-muted-foreground">{title}</h2>
            <span aria-hidden="true" className="h-px w-8 shrink bg-gradient-to-l from-transparent to-border sm:w-24"/>
            <button
                type="button"
                aria-label={paused ? labels.play : labels.pause}
                aria-pressed={paused}
                onClick={() => setPaused(value => !value)}
                className="absolute end-0 inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 ease-out hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
                {paused ? <PlayIcon className="size-4 translate-x-px" aria-hidden="true"/> : <PauseIcon className="size-4" aria-hidden="true"/>}
            </button>
        </div>
        <div className="space-y-1">
            {split.map((rowLogos, r) => <TickerRow key={rowLogos.map(logo => logo.href).join('|')} logos={rowLogos} paused={paused} reverse={r % 2 === 1} speed={speed * (r % 2 === 1 ? 0.8 : 1)}/>)}
        </div>
    </section>;
}

export default WordmarkTicker;
