'use client';

import {useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode} from 'react';
import {
    animate,
    m,
    useMotionValue,
    useMotionValueEvent,
    useReducedMotion,
    useTransform,
    useVelocity,
    type AnimationPlaybackControls,
    type MotionValue,
} from 'motion/react';
import {ArrowLeft, ArrowRight} from 'lucide-react';

/**
 * Anillo de tarjetas en 3D (ECOMM-232), adaptado de «Spin Ring Stats». Todas las tarjetas se colocan desde un solo
 * número, la posición del anillo, así que las flechas, el teclado, el arrastre y el clic en una tarjeta lateral mueven
 * el mismo valor. Las tarjetas que se alejan se pliegan hacia los bordes y, solo mientras el anillo gira rápido, se
 * desenfocan de lado.
 *
 * Diferencias con el original: no avanza solo (sin bucle ni botón de pausa), cada giro dura 450 ms en vez de 1,5 s y las
 * transiciones de los botones y las bandas de color duran 300 ms. Con movimiento reducido el cambio es inmediato y sin
 * desenfoque. Solo la tarjeta del frente es interactiva: las laterales salen del orden del teclado y del lector, y un
 * clic en ellas las trae al frente.
 */

export interface SpinRingItem {
    id: string;
    /** Lo que anuncia la línea de estado cuando la tarjeta llega al frente. */
    label: string;
    /** Fondo de la tarjeta (CSS `background-image`). */
    background: string;
    /** Color de las bandas difusas sobre y bajo el escenario mientras la tarjeta está al frente. */
    glow: string;
}

interface Labels {
    region: string;
    roledescription: string;
    previous: string;
    next: string;
    /** Posición ya traducida, por ejemplo «3 de 15». */
    position: (current: number, total: number) => string;
}

/* Recorrido del anillo: dónde queda una tarjeta a una distancia `a` del frente (0 el frente, 2,5 el fondo), en pasos de
   media tarjeta. Desplazamiento lateral y profundidad en anchos de tarjeta. Una curva Catmull-Rom entre los puntos evita
   quiebres en el movimiento. */
const PATH = {
    x: [0, 0.56, 1.02, 1.36, 1.62, 1.78],
    z: [0, -0.28, -0.62, -1.0, -1.35, -1.6],
    turn: [0, 34, 56, 72, 82, 88],
    fade: [1, 1, 1, 0.97, 0.85, 0],
    stretch: [1, 1, 1, 1.06, 1.18, 1.3],
};

function along(points: number[], a: number) {
    const u = Math.max(0, Math.min(points.length - 1, a * 2));
    const i = Math.min(points.length - 2, Math.floor(u));
    const t = u - i;
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    const t2 = t * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t2 * t);
}

const wrap = (v: number, n: number) => ((v % n) + n) % n;
/** Empuje rápido y asentamiento suave, dentro de 450 ms. */
const SPIN = {duration: 0.45, ease: [0.22, 1, 0.36, 1] as const};

// Grano fino sobre las tarjetas, como película; decorativo.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='280' height='280'><filter id='g' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='discrete' tableValues='0 0 1 1'/><feFuncG type='discrete' tableValues='0 0 1 1'/><feFuncB type='discrete' tableValues='0 0 1 1'/><feFuncA type='discrete' tableValues='0 1 0 1'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`;

export function SpinRing<T extends SpinRingItem>({items, labels, renderCard}: {
    items: T[];
    labels: Labels;
    /** Cara de la tarjeta. `front` indica si está al frente: solo entonces sus enlaces deben ser enfocables. */
    renderCard: (item: T, state: {front: boolean; width: number}) => ReactNode;
}) {
    const reduce = !!useReducedMotion();
    const n = items.length;
    const stageRef = useRef<HTMLDivElement>(null);
    const ring = useMotionValue(0);
    const speed = useVelocity(ring);
    const [front, setFront] = useState(0);
    const [cardW, setCardW] = useState(240);
    const run = useRef<AnimationPlaybackControls | null>(null);
    // Destino del giro en curso: pulsar dos veces seguidas avanza dos tarjetas aunque la primera no haya llegado.
    const target = useRef(0);
    const drag = useRef({on: false, x: 0, start: 0, moved: false});

    useMotionValueEvent(ring, 'change', v => {
        const i = wrap(Math.round(v), n);
        setFront(f => (f === i ? f : i));
    });

    // El tamaño sigue al escenario: el celular ve el mismo anillo, más chico.
    useEffect(() => {
        const el = stageRef.current;
        if (!el) return;
        const fit = () => setCardW(Math.round(Math.max(176, Math.min(280, el.clientWidth * 0.28))));
        fit();
        const ro = new ResizeObserver(fit);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => () => run.current?.stop(), []);

    const go = (to: number) => {
        target.current = to;
        run.current?.stop();
        if (reduce) {
            ring.set(to);
            return;
        }
        run.current = animate(ring, to, SPIN);
    };
    const step = (d: number) => go(target.current + d);

    const onDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        run.current?.stop();
        drag.current = {on: true, x: e.clientX, start: ring.get(), moved: false};
    };
    const onMove = (e: PointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d.on) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 5 && !d.moved) {
            d.moved = true;
            try {
                e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
                /* el arrastre funciona sin captura */
            }
        }
        if (d.moved) ring.set(d.start - dx / (cardW * 1.1));
    };
    const onUp = () => {
        const d = drag.current;
        if (!d.on) return;
        d.on = false;
        if (!d.moved) {
            // Un toque sin arrastre que dejó el anillo a medio camino lo asienta.
            if (ring.get() !== Math.round(ring.get())) go(Math.round(ring.get()));
            return;
        }
        // Un lanzamiento sigue un poco, nunca más de dos tarjetas.
        go(Math.round(ring.get() + Math.max(-2, Math.min(2, ring.getVelocity() * 0.12))));
    };

    const pick = (i: number) => {
        const now = target.current;
        let d = wrap(i - now, n);
        if (d > n / 2) d -= n;
        if (d !== 0) go(now + d);
    };
    // Tras arrastrar, el clic que cierra el gesto no abre la tarjeta.
    const onClickCapture = (e: MouseEvent) => {
        if (!drag.current.moved) return;
        e.preventDefault();
        e.stopPropagation();
        drag.current.moved = false;
    };

    if (!n) return null;
    const current = items[front]!;
    const cardH = Math.round(cardW * 1.25);

    return <div className="spin-ring" role="region" aria-roledescription={labels.roledescription} aria-label={labels.region}>
        <div
            ref={stageRef}
            role="group"
            tabIndex={0}
            aria-label={labels.position(front + 1, n)}
            onKeyDown={e => {
                if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
            }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClickCapture={onClickCapture}
            className="spin-ring-stage relative mx-auto cursor-grab select-none overflow-hidden active:cursor-grabbing"
            style={{height: cardH + 96, touchAction: 'pan-y', perspective: cardW * 3.4}}
        >
            {/* Dos bandas tenues que toman el color de la tarjeta del frente. */}
            {[0, 1].map(k => <div key={k} aria-hidden="true"
                className="spin-ring-band pointer-events-none absolute left-1/2 h-20 w-[min(80%,820px)] -translate-x-1/2"
                style={{top: k === 0 ? -8 : undefined, bottom: k === 1 ? -8 : undefined, color: current.glow}}/>)}
            <div className="absolute left-1/2 top-1/2" style={{transformStyle: 'preserve-3d', width: 0, height: 0}}>
                {items.map((item, i) => <RingCard key={item.id} index={i} count={n} ring={ring} speed={speed} reduce={reduce}
                    width={cardW} height={cardH} background={item.background} front={i === front} onPick={() => pick(i)}>
                    {renderCard(item, {front: i === front, width: cardW})}
                </RingCard>)}
            </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-4">
            <p className="min-w-0 text-sm" aria-live="polite">
                <span className="tabular-nums text-muted-foreground">{String(front + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}</span>
                <span className="ml-3 font-medium">{current.label}</span>
            </p>
            <div className="flex shrink-0 gap-2">
                {([[-1, labels.previous, ArrowLeft, '-140%', '140%'], [1, labels.next, ArrowRight, '140%', '-140%']] as const).map(([d, label, Icon, to, from]) =>
                    <button key={d} type="button" className="spin-ring-button" aria-label={label} onClick={() => step(d)}
                        style={{'--to': to, '--from': from} as CSSProperties}>
                        <span className="spin-ring-track" aria-hidden="true">
                            <Icon className="spin-ring-a size-4" strokeWidth={1.8}/>
                            <Icon className="spin-ring-b size-4" strokeWidth={1.8}/>
                        </span>
                    </button>)}
            </div>
        </div>
    </div>;
}

function RingCard({index, count, ring, speed, reduce, width, height, background, front, onPick, children}: {
    index: number;
    count: number;
    ring: MotionValue<number>;
    speed: MotionValue<number>;
    reduce: boolean;
    width: number;
    height: number;
    background: string;
    front: boolean;
    onPick: () => void;
    children: ReactNode;
}) {
    // Distancia con signo al frente, envuelta para que cada tarjeta tome el camino corto.
    const offset = useTransform(ring, r => wrap(index - r + count / 2, count) - count / 2);
    const transform = useTransform(offset, q => {
        const a = Math.abs(q);
        const s = q < 0 ? -1 : 1;
        const x = s * along(PATH.x, a) * width;
        const z = along(PATH.z, a) * width;
        return `translate(-50%, -50%) translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${(-s * along(PATH.turn, a)).toFixed(2)}deg) scaleX(${along(PATH.stretch, a).toFixed(4)})`;
    });
    const opacity = useTransform(offset, q => Math.max(0, Math.min(1, along(PATH.fade, Math.abs(q)))));
    // Desenfoque lateral solo mientras el anillo gira rápido, más fuerte hacia los bordes.
    const filter = useTransform([offset, speed], ([q, v]: number[]) => {
        if (reduce) return 'none';
        const amount = Math.min(5, Math.abs(v!) * (0.35 + Math.abs(q!)) * 1.1);
        return amount < 0.35 ? 'none' : `blur(${amount.toFixed(2)}px)`;
    });

    return <m.div
        aria-hidden={!front || undefined}
        data-front={front || undefined}
        onClickCapture={front ? undefined : e => { e.preventDefault(); e.stopPropagation(); onPick(); }}
        className="spin-ring-card absolute left-0 top-0 overflow-hidden rounded-[14px] text-white"
        style={{width, height, transform, opacity, filter, backgroundImage: background, backfaceVisibility: 'hidden', willChange: 'transform'}}
    >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 mix-blend-overlay" style={{backgroundImage: GRAIN, backgroundSize: '140px 140px', opacity: 0.16}}/>
        {children}
    </m.div>;
}
