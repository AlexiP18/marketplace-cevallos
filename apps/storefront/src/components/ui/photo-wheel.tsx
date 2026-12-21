"use client";

import {Pause, Play} from "lucide-react";
import {type ReactNode, useEffect, useRef, useState} from "react";
import {cn} from "@/lib/utils";
import {Link} from "@/platform/i18n/navigation";

export type WheelPhoto = {id: string; src: string; alt: string; name: string; price: string; href: string};

type Props = {
    items: WheelPhoto[];
    /** Cuánto avanzan las fotos por cada desplazamiento: 1 las mueve más o menos lo que se movería la página. */
    speed?: number;
    /** Velocidad del giro propio, en porcentaje del ancho por segundo. 0 lo detiene. */
    drift?: number;
    /** Lo que va encima, como el título arriba. Las fotos suben a su derecha. */
    children?: ReactNode;
    className?: string;
    labels: {region: string; pause: string; play: string};
};

/** Un anillo por diseño: tamaño de la foto, radio de la rueda y dónde queda su punto más bajo, en unidades del ancho;
 *  cuántas fotos van alrededor; y el espacio bajo la foto más baja, en porcentaje del alto. */
type Ring = {show: string; size: number; radius: number; x: number; count: number; pad: number};
const RINGS: Ring[] = [
    // Teléfono: fotos grandes en una rueda ancha y plana, centrada bajo el texto.
    {show: "block sm:hidden", size: 44, radius: 150, x: 50, count: 19, pad: 6},
    // Tableta: rueda más cerrada, con el punto bajo a un tercio.
    {show: "hidden sm:block lg:hidden", size: 28, radius: 120, x: 30, count: 24, pad: 3},
    // Escritorio: una quinta parte del ancho por foto; baja a la izquierda y sube con fuerza a la derecha.
    {show: "hidden lg:block", size: 19.5, radius: 103, x: 20, count: 29, pad: 5},
];

/** La apertura: la rueda entra girando estos grados mientras cada foto se abre. */
const SPIN = 55;
/** Ángulo donde queda una foto enfocada con el teclado: un poco a la derecha del punto más bajo. */
const FOCUS_ANGLE = -10;
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";

/**
 * ECOMM-227: rueda de fotos del inicio, del estilo «Photo Wheel» de 21st.dev, sin GSAP (requestAnimationFrame y la
 * Web Animations API). Solo se ve la parte baja de una rueda enorme: entra girando, cada foto se abre y luego gira sola.
 *
 * Cambios frente al original, por accesibilidad y uso:
 * - La página se sigue desplazando: la rueda del ratón y el dedo giran las fotos sin bloquear el desplazamiento.
 * - Un botón pausa y reanuda el giro (WCAG 2.2.2). Pasar el cursor o enfocar una foto también lo detiene.
 * - Cada foto es un enlace a su producto, con el nombre y el precio. Al enfocarla con el teclado, la rueda la trae a la
 *   vista. Las copias repetidas alrededor de la rueda no se anuncian ni reciben el foco.
 * - Con movimiento reducido no hay apertura ni giro propio.
 */
export function PhotoWheel({items, speed = 0.6, drift = 4, children, className, labels}: Props) {
    const section = useRef<HTMLElement>(null);
    const [paused, setPaused] = useState(false);
    const settings = useRef({speed, drift, paused});
    const control = useRef<{wake: () => void} | null>(null);
    useEffect(() => {
        settings.current = {speed, drift, paused};
        control.current?.wake();
    }, [speed, drift, paused]);

    useEffect(() => {
        const box = section.current;
        if (!box || !items.length) return;
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const wheels = [...box.querySelectorAll<HTMLElement>("[data-wheel]")].map(el => ({el, radius: Number(el.dataset.radius)}));

        // Distancia recorrida por el borde, en píxeles, con suavizado; más el giro de apertura en grados. Cada rueda gira
        // la distancia sobre su propio radio, así todos los diseños van al mismo paso.
        const travel = {now: 0, goal: 0};
        const intro = {deg: reduced ? 0 : -SPIN, start: performance.now()};
        const degreesOf = (wheel: {radius: number}, distance: number) => (distance / ((wheel.radius / 100) * (box.clientWidth || 1))) * (180 / Math.PI);
        const render = () => {
            for (const wheel of wheels) wheel.el.style.transform = `rotate(${(intro.deg + degreesOf(wheel, travel.now)).toFixed(3)}deg)`;
        };

        let way = 1;
        let held = 0;
        let drifting = reduced;
        let visible = true;
        let pace = 0;
        let running = false;
        let then = 0;
        let frame = 0;
        const tick = () => {
            const now = performance.now();
            const dt = Math.min(0.05, (now - then) / 1000);
            then = now;
            if (intro.deg !== 0) {
                // power4.out de GSAP: 1 - (1 - t)^5 en 2,6 s.
                const t = Math.min(1, (now - intro.start) / 2600);
                intro.deg = t >= 1 ? 0 : -SPIN * Math.pow(1 - t, 5);
                if (!drifting && now - intro.start > 1400) drifting = true;
            }
            const want = drifting && !held && !reduced && !settings.current.paused ? (way * settings.current.drift * box.clientWidth) / 100 : 0;
            pace += (want - pace) * (1 - Math.exp(-dt * 2.2));
            travel.goal += pace * dt;
            travel.now += (travel.goal - travel.now) * (1 - Math.exp(-dt * 5));
            render();
            const settled = want === 0 && Math.abs(pace) < 0.1 && Math.abs(travel.goal - travel.now) < 0.05 && intro.deg === 0;
            if (!visible || settled) {
                if (want === 0) pace = 0;
                travel.now = travel.goal;
                render();
                running = false;
                return;
            }
            frame = requestAnimationFrame(tick);
        };
        const wake = () => {
            if (running || !visible) return;
            running = true;
            then = performance.now();
            frame = requestAnimationFrame(tick);
        };
        control.current = {wake};
        const push = (px: number) => {
            if (px !== 0) way = Math.sign(px);
            travel.goal += px * settings.current.speed;
            if (reduced) {
                travel.now = travel.goal;
                render();
                return;
            }
            wake();
        };

        // Apertura: cada foto crece en su lugar y su imagen se asienta desde un leve acercamiento, de izquierda a derecha.
        render();
        const openings: Animation[] = [];
        if (!reduced) {
            for (const el of box.querySelectorAll<HTMLElement>("[data-frame]")) {
                const angle = Number(el.dataset.angle);
                const step = Number(el.dataset.step);
                const order = Math.min(Math.max((30 - angle) / step, 0), 10);
                const delay = 150 + order * 80;
                openings.push(el.animate([{transform: "scale(0.6)", opacity: 0}, {transform: "scale(1)", opacity: 1}], {duration: 1800, delay, easing: EASE_OUT, fill: "backwards"}));
                const img = el.querySelector("img");
                if (img) openings.push(img.animate([{transform: "scale(1.45)"}, {transform: "scale(1)"}], {duration: 2400, delay, easing: EASE_OUT, fill: "backwards"}));
            }
            wake();
        }

        // La rueda del ratón y el dedo giran las fotos; la página sigue desplazándose (escuchas pasivas).
        const onWheel = (event: WheelEvent) => {
            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box.clientHeight : 1;
            push((event.deltaY + event.deltaX) * unit);
        };
        let lastX = 0;
        let lastY = 0;
        const onTouchStart = (event: TouchEvent) => {
            lastX = event.touches[0].clientX;
            lastY = event.touches[0].clientY;
        };
        const onTouchMove = (event: TouchEvent) => {
            const touch = event.touches[0];
            push(lastY - touch.clientY + (lastX - touch.clientX));
            lastX = touch.clientX;
            lastY = touch.clientY;
        };
        // Cursor encima o foco en una foto: la rueda se detiene con suavidad.
        const hold = () => {
            held++;
            wake();
        };
        const release = () => {
            held = Math.max(0, held - 1);
            wake();
        };
        // Al enfocar una foto con el teclado, la rueda visible la lleva a un lugar a la vista.
        const onFocusIn = (event: FocusEvent) => {
            const el = (event.target as HTMLElement).closest<HTMLElement>("[data-frame]");
            if (!el) return;
            hold();
            const wheel = wheels.find(item => item.el.offsetParent !== null && item.el.contains(el));
            if (!wheel) return;
            const place = Number(el.dataset.place);
            const current = intro.deg + degreesOf(wheel, travel.goal);
            let target = FOCUS_ANGLE + place;
            target += Math.round((current - target) / 360) * 360;
            travel.goal += ((target - current) * Math.PI / 180) * (wheel.radius / 100) * (box.clientWidth || 1);
            if (reduced) {
                travel.now = travel.goal;
                render();
            } else wake();
        };
        const onFocusOut = (event: FocusEvent) => {
            if ((event.target as HTMLElement).closest("[data-frame]")) release();
        };
        const frames = [...box.querySelectorAll<HTMLElement>("[data-frame]")];
        for (const el of frames) {
            el.addEventListener("pointerenter", hold);
            el.addEventListener("pointerleave", release);
        }
        box.addEventListener("focusin", onFocusIn);
        box.addEventListener("focusout", onFocusOut);
        const io = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) wake();
        });
        io.observe(box);
        const ro = new ResizeObserver(render);
        ro.observe(box);
        box.addEventListener("wheel", onWheel, {passive: true});
        box.addEventListener("touchstart", onTouchStart, {passive: true});
        box.addEventListener("touchmove", onTouchMove, {passive: true});
        return () => {
            cancelAnimationFrame(frame);
            control.current = null;
            for (const animation of openings) animation.cancel();
            io.disconnect();
            ro.disconnect();
            for (const el of frames) {
                el.removeEventListener("pointerenter", hold);
                el.removeEventListener("pointerleave", release);
            }
            box.removeEventListener("focusin", onFocusIn);
            box.removeEventListener("focusout", onFocusOut);
            box.removeEventListener("wheel", onWheel);
            box.removeEventListener("touchstart", onTouchStart);
            box.removeEventListener("touchmove", onTouchMove);
        };
    }, [items]);

    return (
        <section ref={section} aria-label={labels.region} className={cn("relative touch-pan-y overflow-clip [container-type:inline-size]", className)} data-photo-wheel>
            {children}
            {items.length > 0 && RINGS.map(ring => {
                const step = 360 / ring.count;
                return (
                    <div key={ring.show} className={cn("pointer-events-none absolute inset-0", ring.show)}>
                        {/* El centro de la rueda, puesto para que la foto más baja quede un poco sobre el borde inferior. */}
                        <div data-wheel data-radius={ring.radius} className="absolute" style={{left: `${ring.x}cqw`, bottom: `calc(${ring.pad}% + ${ring.size / 2 + ring.radius}cqw)`}}>
                            {Array.from({length: ring.count}, (_, i) => {
                                // Si la cuenta deja la última foto igual a la primera, toma una del medio.
                                let k = i % items.length;
                                if (i === ring.count - 1 && k === 0 && items.length > 2) k = Math.floor(items.length / 2);
                                const item = items[k];
                                // Solo la primera copia de cada foto se anuncia y recibe el foco.
                                const first = i < items.length;
                                const angle = -(((i * step + 180) % 360) - 180);
                                return (
                                    <div key={i} className="absolute top-0 left-0 aspect-square origin-top-left" style={{width: `${ring.size}cqw`, transform: `rotate(${(-i * step).toFixed(3)}deg) translateY(${ring.radius}cqw) translate(-50%, -50%)`}}>
                                        <Link
                                            href={item.href}
                                            data-frame
                                            data-angle={angle.toFixed(2)}
                                            data-step={step.toFixed(3)}
                                            data-place={(i * step).toFixed(3)}
                                            tabIndex={first ? undefined : -1}
                                            aria-hidden={first ? undefined : true}
                                            className="photo-wheel-frame pointer-events-auto relative block size-full overflow-hidden rounded-[6%]"
                                        >
                                            {/* fotos del servidor de imágenes, ya en el tamaño de la rueda */}
                                            <img src={item.src} alt={first ? item.alt : ""} decoding="async" draggable={false} className="size-full object-contain p-[8%]"/>
                                            <span className="photo-wheel-caption absolute inset-x-0 bottom-0 flex min-w-0 flex-col px-[6%] py-[4%] sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                                                <span className="truncate text-[clamp(0.75rem,1.6cqw,0.95rem)] font-semibold">{item.name}</span>
                                                <span className="shrink-0 text-[clamp(0.75rem,1.5cqw,0.9rem)] font-bold tabular-nums">{item.price}</span>
                                            </span>
                                        </Link>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
            {items.length > 0 && <button
                type="button"
                onClick={() => setPaused(value => !value)}
                aria-pressed={paused}
                aria-label={paused ? labels.play : labels.pause}
                className="photo-wheel-pause absolute bottom-4 right-4 z-20 grid size-11 place-items-center rounded-full"
            >
                {paused ? <Play className="size-4 translate-x-px" aria-hidden="true"/> : <Pause className="size-4" aria-hidden="true"/>}
            </button>}
        </section>
    );
}

export default PhotoWheel;
