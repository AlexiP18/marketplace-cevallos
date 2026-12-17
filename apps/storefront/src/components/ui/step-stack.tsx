'use client';

import {useEffect, useRef, type CSSProperties, type ReactNode} from 'react';

export type Step = {
    /** Cara de la tarjeta. Se dibuja dos veces, normal y llena de la luz mientras sube, así que se colorea con
     *  var(--step-bg), var(--step-ink), var(--step-mute), var(--step-accent) y var(--step-track), cada una con su valor
     *  por defecto; la copia llena las cambia por los colores de la luz. */
    content: ReactNode;
    /** Lo que oyen los lectores de pantalla para este paso. */
    label: string;
};

type Props = {
    steps: Step[];
    /** La línea gigante que se desliza detrás del mazo. Decorativa; sin ella, el mazo va solo (ECOMM-244). */
    marquee?: string;
    /** Alto de la sección, en pantallas. Más es más lento. */
    length?: number;
    /** Alto de la tarjeta como fracción de su ancho. */
    aspect?: number;
    radius?: number;
    /** La luz: la tarjeta sube llena de ella y se vacía al asentarse. */
    tint?: string;
    tintInk?: string;
    /** Cuánto se curva la tarjeta al subir, en grados del borde inferior al superior. */
    curl?: number;
    /** 0 asienta sin rebote; 1 se pasa y se balancea. */
    bounce?: number;
    /** Capas dentro de la pantalla fija, bajo la línea y las tarjetas. */
    children?: ReactNode;
    /** Versión sin movimiento: se muestra en lugar del mazo con movimiento reducido. */
    still: ReactNode;
    marqueeClassName?: string;
    className?: string;
};

const SEG = 16; // franjas horizontales por tarjeta, para que se curve como una hoja
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** La cara: normal, la misma llena de la luz bajo una máscara suave, y la sombra de la curva. */
function Face({step}: {step: Step}) {
    const mask = 'radial-gradient(circle at 50% 0%, #000 calc(var(--fill) * 130% - 22%), transparent calc(var(--fill) * 130% - 4%))';
    return <>
        <div className="absolute inset-0">{step.content}</div>
        <div className="absolute inset-0" style={{
            ['--step-bg' as string]: 'var(--tint)',
            ['--step-ink' as string]: 'var(--tint-ink)',
            ['--step-mute' as string]: 'color-mix(in srgb, var(--tint-ink) 80%, transparent)',
            ['--step-accent' as string]: 'var(--tint-ink)',
            ['--step-track' as string]: 'color-mix(in srgb, var(--tint-ink) 28%, transparent)',
            maskImage: mask,
            WebkitMaskImage: mask,
        }}>{step.content}</div>
        <span className="pointer-events-none absolute inset-0" style={{background: 'linear-gradient(0deg, transparent 35%, #0b1222)', opacity: 'var(--sh)'}}/>
        <span className="pointer-events-none absolute inset-0 bg-[#0b1222]" style={{opacity: 'var(--dim)'}}/>
    </>;
}

/** Una franja de la tarjeta, de abajo hacia arriba: su parte de la cara y la franja siguiente articulada en su borde. */
function Strip({step, k}: {step: Step; k: number}) {
    const top = 1 - (k + 1) / SEG;
    const bottom = k / SEG;
    const pct = (v: number) => `calc(${(v * 100).toFixed(3)}% - 1px)`;
    return <div className="absolute left-0 w-full [transform-style:preserve-3d]" style={{
        bottom: k === 0 ? 0 : '100%',
        height: k === 0 ? `${100 / SEG}%` : '100%',
        transformOrigin: '50% 100%',
        transform: k === 0 ? undefined : 'rotateX(calc(var(--c) * 1deg))',
    }}>
        <div className="absolute left-0 w-full overflow-hidden" style={{top: `${-(SEG - 1 - k) * 100}%`, height: `${SEG * 100}%`, borderRadius: 'var(--radius)', clipPath: `inset(${pct(top)} 0 ${pct(bottom)} 0)`}}>
            <Face step={step}/>
        </div>
        {k + 1 < SEG && <Strip step={step} k={k + 1}/>}
    </div>;
}

/**
 * Un proceso contado como un mazo (ECOMM-232), adaptado de «Step Stack». La pantalla queda fija mientras se desplaza la
 * página y los pasos suben uno a uno como hojas que salen de una ranura: curvados, llenos de la luz, se aplanan al
 * asentarse y se vacían hasta su color normal. Los anteriores quedan en la pila, un poco más arriba y más chicos.
 *
 * Diferencias con el original: todo sigue al desplazamiento y se detiene cuando se asienta; la línea gigante no se
 * desliza sola ni las tarjetas se balancean, así que no hay bucle. Los resortes asientan en cerca de medio segundo. Con
 * movimiento reducido se muestra `still` en su lugar (CSS `motion-reduce`). El mazo es decorativo (`aria-hidden`): los lectores reciben los
 * pasos en una lista.
 */
export function StepStack({steps, marquee, length = 4, aspect = 1.12, radius = 24, tint = '#a04018', tintInk = '#ffffff', curl = 110, bounce = 0.2, children, still, marqueeClassName = '', className = ''}: Props) {
    const section = useRef<HTMLElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const settings = useRef({aspect, curl, bounce});
    useEffect(() => {
        settings.current = {aspect, curl, bounce};
    });

    useEffect(() => {
        // Con movimiento reducido el mazo está oculto por CSS y no corre ningún cuadro.
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const sec = section.current!;
        const pane = panel.current!;
        const els = [...pane.querySelectorAll<HTMLDivElement>('[data-step]')];
        const band = pane.querySelector<HTMLDivElement>('[data-band]');
        const unit = pane.querySelector<HTMLSpanElement>('[data-unit]');
        const deck = pane.querySelector<HTMLDivElement>('[data-deck]');
        const n = els.length;
        const spring = els.map(() => ({x: 0, v: 0}));
        const lean = {x: 0, v: 0};
        let raf = 0;
        let then = performance.now();
        let P = -1;
        let lastP = 0;
        let W = 0;
        let H = 0;
        let size = {w: 0, h: 0};
        let unitW = 1;
        let running = false;
        let visible = false;

        const layout = () => {
            W = pane.clientWidth;
            H = pane.clientHeight;
            // En el celular el mazo es más chico y va más abajo (`top-[62%]`), para no tapar el título de la sección.
            const w = W < 640 ? Math.min(W * 0.62, 300, (H * 0.34) / settings.current.aspect) : Math.min(W * 0.24, 340, (H * 0.52) / settings.current.aspect);
            size = {w, h: w * settings.current.aspect};
            els.forEach(el => {
                el.style.width = `${w}px`;
                el.style.height = `${size.h}px`;
                el.style.margin = `${-size.h / 2}px 0 0 ${-w / 2}px`;
            });
            unitW = unit?.offsetWidth || 1;
            if (deck) deck.style.perspective = `${Math.max(800, W * 0.9)}px`;
        };

        const frame = (now: number) => {
            const dt = Math.min(0.05, (now - then) / 1000);
            then = now;
            const {curl, bounce} = settings.current;
            const rect = sec.getBoundingClientRect();
            const target = clamp(-rect.top / Math.max(1, rect.height - H));
            P = P < 0 ? target : P + (target - P) * (1 - Math.exp(-dt * 16));
            pane.style.setProperty('--p', P.toFixed(4));
            const speed = (P - lastP) / Math.max(dt, 1e-3);
            lastP = P;

            // Cada paso sube en su ventana y luego se queda mientras se lee; el último queda en la pila.
            const FIRST = 0.07;
            const LAST = 0.9;
            const GAP = n > 1 ? (LAST - FIRST) / n : LAST - FIRST;
            const RISE = Math.min(0.1, GAP * 0.7);
            const k = 160;
            const c = 2 * Math.sqrt(k) * (1 - bounce * 0.55);
            const sub = Math.ceil(dt / 0.008);
            let moving = Math.abs(target - P) > 1e-4;
            els.forEach((_, i) => {
                const goal = clamp((P - FIRST - i * GAP) / RISE);
                const s = spring[i]!;
                for (let q = 0; q < sub; q++) {
                    const h = dt / sub;
                    s.v += (k * (goal - s.x) - c * s.v) * h;
                    s.x += s.v * h;
                }
                if (Math.abs(s.v) > 1e-3 || Math.abs(goal - s.x) > 1e-3) moving = true;
            });
            // El mazo se inclina según la velocidad del desplazamiento, con un resorte más blando.
            const leanGoal = clamp(speed * 26, -1, 1);
            for (let q = 0; q < sub; q++) {
                const h = dt / sub;
                lean.v += (60 * (leanGoal - lean.x) - 2 * Math.sqrt(60) * 0.8 * lean.v) * h;
                lean.x += lean.v * h;
            }
            if (Math.abs(lean.v) > 1e-3 || Math.abs(lean.x) > 1e-3) moving = true;

            els.forEach((el, i) => {
                const x = clamp(spring[i]!.x, -0.1, 1.15);
                const up = clamp(x);
                if (x <= 0.001) {
                    el.style.visibility = 'hidden';
                    return;
                }
                el.style.visibility = 'visible';
                // Cuántas tarjetas cayeron encima: como en una pila, sube un poco y se achica por cada una.
                let back = 0;
                for (let j = i + 1; j < n; j++) back += clamp(spring[j]!.x);
                const y = (1 - x) * (H / 2 + size.h * 0.95) - back * size.h * 0.075;
                const z = Math.sin(Math.PI * up) * 60;
                const rx = 12 * (1 - up) + lean.x * 8 * up;
                const rz = (i % 2 ? 1 : -1) * 7 * (1 - up) ** 1.5;
                el.style.transform = `translate3d(0, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${(1 - back * 0.05).toFixed(4)})`;
                const bend = curl * (1 - up) ** 1.4;
                el.style.setProperty('--c', (bend / (SEG - 1)).toFixed(3));
                // Plana, es una sola cara y no se ven costuras en sus bordes.
                const flat = bend < 0.3;
                (el.children[0] as HTMLElement).style.visibility = flat ? 'hidden' : '';
                (el.children[1] as HTMLElement).style.visibility = flat ? '' : 'hidden';
                el.style.setProperty('--sh', Math.min(0.55, bend / 160).toFixed(3));
                el.style.setProperty('--dim', Math.min(0.45, back * 0.12).toFixed(3));
                el.style.setProperty('--fill', (1 - smooth(clamp((x - 0.45) / 0.5))).toFixed(3));
            });

            // La línea se desliza solo con el desplazamiento.
            if (band) band.style.transform = `translate3d(${(-(((P * W * 2.4) % unitW) + unitW)).toFixed(1)}px, 0, 0)`;

            if (visible && moving) raf = requestAnimationFrame(frame);
            else running = false;
        };

        const wake = () => {
            if (running || !visible) return;
            running = true;
            then = performance.now();
            raf = requestAnimationFrame(frame);
        };
        const io = new IntersectionObserver(([e]) => {
            visible = !!e?.isIntersecting;
            wake();
        }, {rootMargin: '100px'});
        io.observe(sec);
        layout();
        const ro = new ResizeObserver(() => {
            layout();
            wake();
        });
        ro.observe(pane);
        window.addEventListener('scroll', wake, {passive: true});
        void document.fonts.ready.then(() => {
            layout();
            wake();
        });
        return () => {
            cancelAnimationFrame(raf);
            io.disconnect();
            ro.disconnect();
            window.removeEventListener('scroll', wake);
        };
    }, [steps.length]);

    // Las dos versiones van en el HTML y `motion-reduce` muestra una: así el servidor y el navegador coinciden.
    return <>
    <section ref={section} className={`relative motion-reduce:hidden ${className}`} style={{height: `calc(${length} * 100svh)`}}>
        <div ref={panel} className="sticky top-0 h-svh overflow-hidden" style={{'--tint': tint, '--tint-ink': tintInk, '--radius': `${radius}px`, '--p': 0} as CSSProperties}>
            {children}
            {marquee && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden">
                <div data-band="" className={`flex w-max whitespace-nowrap will-change-transform ${marqueeClassName}`}>
                    {[0, 1, 2, 3, 4].map(u => <span key={u} data-unit={u === 0 ? '' : undefined} className="flex items-center">
                        {marquee}
                        <span className="mx-[0.35em] inline-block h-[0.16em] w-[0.16em] rounded-full bg-[var(--tint)]"/>
                    </span>)}
                </div>
            </div>}
            {/* Cada tarjeta se dibuja aparte y en orden: una nueva siempre queda sobre una anterior. */}
            <div data-deck="" className="pointer-events-none absolute left-1/2 top-[62%] h-0 w-0 sm:top-1/2" style={{perspectiveOrigin: '0 0'}} aria-hidden="true">
                {steps.map((step, i) => <div key={i} data-step="" className="absolute left-0 top-0 will-change-transform [transform-style:preserve-3d]" style={{visibility: 'hidden', transformOrigin: '50% 0%'}}>
                    <div className="absolute inset-0 [transform-style:preserve-3d]"><Strip step={step} k={0}/></div>
                    <div className="absolute inset-0 overflow-hidden shadow-[0_30px_60px_-30px_rgba(0,0,0,0.7)]" style={{borderRadius: 'var(--radius)', visibility: 'hidden'}}>
                        <Face step={step}/>
                    </div>
                </div>)}
            </div>
            <ol className="sr-only">{steps.map((s, i) => <li key={i}>{s.label}</li>)}</ol>
        </div>
    </section>
    <div className="hidden motion-reduce:block">{still}</div>
    </>;
}
