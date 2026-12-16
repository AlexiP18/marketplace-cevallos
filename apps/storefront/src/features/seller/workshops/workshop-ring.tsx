'use client';

import Image from 'next/image';
import {ArrowRight} from 'lucide-react';
import {m} from 'motion/react';
import {Link} from '@/platform/i18n/navigation';
import {SpinRing, type SpinRingItem} from '@/components/ui/spin-ring';

export interface WorkshopSlide {
    id: string;
    slug: string;
    name: string;
    logo: string | null;
    /** Cantidad de productos. */
    count: number;
    /** Cantidad de productos ya traducida, por ejemplo «5 productos». */
    products: string;
    /** Unidad junto a la cifra grande, por ejemplo «productos». */
    unit: string;
}

interface Labels {
    region: string;
    roledescription: string;
    view: string;
    previous: string;
    next: string;
    /** Plantilla con `{current}` y `{total}`. */
    position: string;
}

/* Cinco familias de tonos apagados, como fotos desenfocadas: cada tarjeta recorre la suya en diagonal con su propia luz
   encima. Las luces no pasan de 12 % y un velo negro del 25 % cubre la tarjeta: el texto blanco queda en 5,7:1 o más
   (AA) sobre el punto más claro de cualquier familia. */
const TONES = [
    {tones: ['#4f7da3', '#3f6d94', '#2f5679', '#24425e'], angle: 168, light: 'linear-gradient(64deg, transparent 30%, rgba(255,255,255,0.12) 48%, transparent 64%)', glow: '#7fa7c8'},
    {tones: ['#b8532c', '#a4461f', '#8c3a19', '#742f14'], angle: 205, light: 'linear-gradient(20deg, rgba(255,236,222,0.12) 0%, transparent 38%)', glow: '#ef9270'},
    {tones: ['#6f7a3c', '#5f6a33', '#4f592b', '#424a24'], angle: 180, light: 'linear-gradient(180deg, transparent 52%, rgba(240,246,214,0.12) 78%, transparent 100%)', glow: '#cbb96b'},
    {tones: ['#4b201b', '#6b2c20', '#7d3420', '#5a2414'], angle: 145, light: 'linear-gradient(325deg, rgba(232,140,82,0.12) 0%, transparent 46%)', glow: '#903e24'},
    {tones: ['#5f6c49', '#556343', '#434f36', '#343e2a'], angle: 190, light: 'linear-gradient(232deg, transparent 18%, rgba(230,236,206,0.12) 34%, transparent 50%)', glow: '#6c7a55'},
] as const;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]!.toLocaleUpperCase()).join('');

type RingSlide = WorkshopSlide & SpinRingItem;

/** Un punto por producto (hasta 20) que se encienden al llegar la tarjeta al frente, en menos de 500 ms. */
function ProductDots({count, play}: {count: number; play: boolean}) {
    const lit = Math.min(20, count);
    return <svg className="mt-4 h-8 w-[70%] overflow-visible" viewBox="0 0 160 32" aria-hidden="true">
        {Array.from({length: 20}, (_, i) => {
            const cx = 6 + (i % 10) * 16.5;
            const cy = i < 10 ? 9 : 23;
            return <g key={i}>
                <circle cx={cx} cy={cy} r={2.6} fill="rgba(255,255,255,0.22)"/>
                {i < lit && <m.circle cx={cx} cy={cy} r={2.6} fill="#fff" style={{transformOrigin: `${cx}px ${cy}px`}}
                    initial={false} animate={{scale: play ? 1 : 0}} transition={{duration: 0.2, ease: [0.22, 1, 0.36, 1], delay: play ? i * 0.015 : 0}}/>}
            </g>;
        })}
    </svg>;
}

/**
 * Talleres del inicio en un anillo 3D (ECOMM-232), con el estilo «Spin Ring Stats»: cada tarjeta muestra el nombre, el
 * logo, la cantidad de productos como cifra grande y el enlace al taller. Reemplaza al carrusel continuo de ECOMM-89; no
 * avanza solo, así que no necesita el botón de pausa que ECOMM-197 quitó.
 */
export function WorkshopRing({slides, labels}: {slides: WorkshopSlide[]; labels: Labels}) {
    const items: RingSlide[] = slides.map((slide, i) => {
        const tone = TONES[i % TONES.length]!;
        const [top, upper, lower, bottom] = tone.tones;
        return {
            ...slide,
            label: `${slide.name}, ${slide.products}`,
            glow: tone.glow,
            background: `${tone.light}, linear-gradient(${tone.angle}deg, ${top} 0%, ${upper} 34%, ${lower} 68%, ${bottom} 100%)`,
        };
    });
    return <div className="mt-6">
        <SpinRing items={items} labels={{
            region: labels.region,
            roledescription: labels.roledescription,
            previous: labels.previous,
            next: labels.next,
            position: (current, total) => labels.position.replace('{current}', String(current)).replace('{total}', String(total)),
        }} renderCard={(slide, {front, width}) => <div className="relative flex h-full flex-col bg-black/25 p-[7%]">
            <div className="flex items-start justify-between gap-3">
                <p className="line-clamp-2 font-semibold leading-snug" style={{fontSize: Math.max(13, width * 0.06)}}>{slide.name}</p>
                <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-white text-sm font-bold text-[#843210]"
                      style={{width: Math.max(36, width * 0.17), height: Math.max(36, width * 0.17)}} aria-hidden="true">
                    {slide.logo ? <Image src={slide.logo} alt="" fill sizes="56px" className="object-contain p-1"/> : initials(slide.name)}
                </span>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center">
                <p className="flex flex-col items-center">
                    <span className="font-display font-light leading-none tracking-[-0.04em]" style={{fontSize: width * (slide.count > 99 ? 0.22 : 0.3)}}>{slide.count}</span>
                    <span className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-white/90">{slide.unit}</span>
                </p>
                <ProductDots count={slide.count} play={front}/>
            </div>
            <Link href={`/workshops/${slide.slug}`} tabIndex={front ? undefined : -1} draggable={false}
                  className="inline-flex min-h-11 items-center gap-1.5 self-start rounded text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                {labels.view}<span className="sr-only">: {slide.name}</span><ArrowRight className="size-4" aria-hidden="true"/>
            </Link>
        </div>}/>
    </div>;
}
