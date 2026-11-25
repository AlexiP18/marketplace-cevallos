'use client';

import {useState, type CSSProperties} from 'react';
import Image from 'next/image';
import {ArrowRight, Package, Pause, Play} from 'lucide-react';
import {Link} from '@/platform/i18n/navigation';

export interface WorkshopSlide {
    id: string;
    slug: string;
    name: string;
    logo: string | null;
    /** Cantidad de productos ya traducida, por ejemplo «5 productos». */
    products: string;
    band: {css: string | null; image: string | null; overlay: number} | null;
}

interface Labels {
    region: string;
    roledescription: string;
    pause: string;
    play: string;
    view: string;
}

/** Copias necesarias para que una vuelta llene pantallas anchas aunque haya pocos talleres. */
const MIN_SLIDES = 6;
const SECONDS_PER_SLIDE = 5;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]!.toLocaleUpperCase()).join('');

function Slide({slide, view, copy}: {slide: WorkshopSlide; view: string; copy: boolean}) {
    return <Link href={`/workshops/${slide.slug}`} tabIndex={copy ? -1 : undefined} aria-hidden={copy || undefined}
                 className="group flex h-full w-72 flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <span className="relative isolate block h-16 bg-muted" style={slide.band?.css ? {background: slide.band.css} : undefined} aria-hidden="true">
            {slide.band?.image && <>
                <Image src={slide.band.image} alt="" fill sizes="288px" className="-z-20 object-cover"/>
                <span className="absolute inset-0 -z-10 bg-black" style={{opacity: slide.band.overlay}}/>
            </>}
        </span>
        <span className="flex flex-1 flex-col p-4 pt-0">
            <span className="relative -mt-8 grid size-16 place-items-center overflow-hidden rounded-lg border bg-white text-base font-bold text-[#843210] shadow-sm" aria-hidden="true">
                {slide.logo ? <Image src={slide.logo} alt="" fill sizes="64px" className="object-contain p-1"/> : initials(slide.name)}
            </span>
            <span className="mt-3 line-clamp-1 font-semibold leading-snug">{slide.name}</span>
            <span className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Package className="size-4 shrink-0" aria-hidden="true"/>{slide.products}
            </span>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 group-hover:underline">
                {view}<ArrowRight className="size-4" aria-hidden="true"/>
            </span>
        </span>
    </Link>;
}

/**
 * Carrusel de talleres del inicio (ECOMM-89): avanza solo en un ciclo continuo. Dos copias idénticas de la fila se
 * desplazan la mitad de su ancho y vuelven al inicio sin salto. Se pausa con el mouse encima, al enfocar una tarjeta
 * o con el botón (contenido en movimiento, WCAG 2.2.2). El teclado y los lectores de pantalla recorren cada taller una
 * sola vez: las copias llevan `aria-hidden` y `tabIndex={-1}`. No son `inert` (ECOMM-115): un elemento `inert` no
 * recibe clics, y cuando la copia era la tarjeta visible el clic no abría el taller. Con «reducir movimiento» no hay
 * animación y la fila se desplaza a mano (CSS).
 */
export function WorkshopCarousel({slides, labels}: {slides: WorkshopSlide[]; labels: Labels}) {
    const [paused, setPaused] = useState(false);
    const repeats = Math.max(1, Math.ceil(MIN_SLIDES / slides.length));
    const row = Array.from({length: repeats}, (_, round) => slides.map(slide => ({slide, copy: round > 0}))).flat();
    const style = {'--marquee-duration': `${row.length * SECONDS_PER_SLIDE}s`} as CSSProperties;

    return <div className="workshop-carousel relative mt-6" data-paused={paused} role="region" aria-roledescription={labels.roledescription} aria-label={labels.region}>
        <button type="button" onClick={() => setPaused(value => !value)} aria-pressed={paused}
                className="workshop-pause absolute -top-14 right-0 grid size-11 place-items-center rounded-full border bg-card text-foreground transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            {paused ? <Play className="size-4" aria-hidden="true"/> : <Pause className="size-4" aria-hidden="true"/>}
            <span className="sr-only">{paused ? labels.play : labels.pause}</span>
        </button>
        <div className="workshop-viewport overflow-hidden py-1">
            <div className="workshop-track flex w-max" style={style}>
                {[false, true].map(duplicate => <ul key={String(duplicate)} className="flex gap-4 pr-4" {...(duplicate ? {'aria-hidden': true, 'data-copy': ''} : {})}>
                    {row.map(({slide, copy}, index) => <li key={`${slide.id}-${index}`} {...(copy ? {'aria-hidden': true, 'data-copy': ''} : {})}>
                        <Slide slide={slide} view={labels.view} copy={copy || duplicate}/>
                    </li>)}
                </ul>)}
            </div>
        </div>
    </div>;
}
