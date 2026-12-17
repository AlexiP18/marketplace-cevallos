'use client';

import Image from 'next/image';
import {ArrowUpRight, Store} from 'lucide-react';
import {LayoutGroup, motion, useReducedMotion} from 'motion/react';
import {type CSSProperties, type ReactNode, useState} from 'react';
import {cn} from '@/lib/utils';
import {Link} from '@/platform/i18n/navigation';
import {expandLayout, initialLayout, placement} from './fluid-grid-layout';

/** Foto de producto (completa, sobre blanco, por encima del texto) o logo de un taller sobre su propio fondo. */
export type FluidGridMedia =
    | {kind: 'photo'; src: string}
    | {kind: 'logo'; src: string | null; initials: string; background?: string | null; backgroundImage?: string | null};

export interface FluidGridItem {
    id: string;
    title: string;
    subtitle?: ReactNode;
    href: string;
    media: FluidGridMedia;
    /** Nombre del botón que amplía la foto, p. ej. «Ampliar Botín Andes». */
    expandLabel: string;
    /** Nombre del enlace, p. ej. «Ver el modelo Botín Andes». */
    linkLabel: string;
}

function Media({media, title, expanded, sizes}: {media: FluidGridMedia; title: string; expanded: boolean; sizes: string}) {
    // Las fotos de producto son de estudio, sobre blanco: completas y por encima del texto, sin recortar el modelo.
    if (media.kind === 'photo') return <div className="absolute inset-0 bg-white">
        <div className="absolute inset-x-3 top-3 bottom-16 sm:inset-x-5 sm:bottom-20">
            <Image src={media.src} alt={title} fill sizes={sizes} className="object-contain"/>
        </div>
    </div>;
    const background: CSSProperties = media.background ? {background: media.background} : {};
    return <div className="absolute inset-0 bg-[#1E293B]" style={background}>
        {media.backgroundImage && <Image src={media.backgroundImage} alt="" fill sizes={sizes} className="object-cover opacity-70"/>}
        {/* El logo del taller, centrado y grande, es lo primero que se ve de la foto. */}
        {/* Sobre el degradado del texto (z-10), para que el logo no se oscurezca. */}
        <span className={cn('absolute left-1/2 top-[42%] z-10 grid -translate-x-1/2 -translate-y-1/2 place-items-center overflow-hidden rounded-2xl bg-white text-xl font-bold text-[#843210] shadow-xl ring-1 ring-black/5 transition-[width,height] duration-300 ease-out motion-reduce:transition-none',
            expanded ? 'size-20 sm:size-24' : 'size-14 sm:size-16')}>
            {media.src ? <Image src={media.src} alt={title} fill sizes="112px" className="object-contain p-2"/>
                : <span role="img" aria-label={title}>{media.initials || <Store className="size-8" aria-hidden="true"/>}</span>}
        </span>
    </div>;
}

/**
 * ECOMM-244: galería en dos filas, del estilo «Fluid Expanding Grid» de 21st.dev. Al pulsar una foto ocupa todo el ancho de
 * su fila y su vecina pasa a la otra. Cada foto tiene un botón para ampliarla y un enlace a su producto o taller. El
 * cambio dura 350 ms y no se anima con «reducir movimiento». Con una o dos fotos, cada una ocupa su fila.
 */
export function FluidExpandingGrid({items, label, id = 'fluid-grid', className}: {items: FluidGridItem[]; label: string; id?: string; className?: string}) {
    // Con tres, siempre hay una fila con dos fotos y otra con una: una cuarta no tendría lugar al ampliar.
    const shown = items.slice(0, 3);
    const [layout, setLayout] = useState(() => initialLayout(shown.map(item => item.id)));
    const reduce = useReducedMotion();
    const transition = reduce ? {duration: 0} : {type: 'tween' as const, duration: 0.35, ease: 'easeInOut' as const};
    if (!shown.length) return null;
    const rows = shown.length === 1 ? 1 : 2;

    return <LayoutGroup id={id}>
        <ul aria-label={label} className={cn('grid w-full grid-cols-2 gap-3 sm:gap-4', rows === 1 ? 'h-56 grid-rows-1 sm:h-64' : 'h-[26rem] grid-rows-2', className)} data-fluid-grid>
            {shown.map(item => {
                const {gridRow, gridColumn, expanded} = placement(layout, item.id);
                return <motion.li key={item.id} layout transition={{layout: transition}} style={{gridRow, gridColumn}}
                                  className={cn('relative min-h-0 min-w-0', expanded ? 'z-20' : 'z-10')} data-fluid-item={item.id} data-expanded={expanded || undefined}>
                    <div className="absolute inset-0 overflow-hidden rounded-[2rem] ring-1 ring-white/15">
                        <Media media={item.media} title={item.title} expanded={expanded} sizes={expanded ? '(min-width: 1024px) 40vw, 90vw' : '(min-width: 1024px) 20vw, 45vw'}/>
                        {/* Degradado bajo el texto: el blanco mantiene 4,5:1 aunque la foto sea clara. */}
                        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 via-black/60 to-transparent sm:h-28" aria-hidden="true"/>
                    </div>
                    <button type="button" aria-pressed={expanded} aria-label={item.expandLabel} onClick={() => setLayout(current => expandLayout(current, item.id))}
                            className="absolute inset-0 z-10 cursor-pointer rounded-[2rem] transition-shadow duration-200 hover:shadow-[inset_0_0_0_2px_rgba(255,255,255,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3B48C] aria-pressed:cursor-default"/>
                    {/* El texto usa todo el ancho de la foto; el enlace va arriba, para que el nombre no se corte en un teléfono. */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3 text-white sm:p-5">
                        <p className={cn('truncate font-semibold tracking-tight [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]', expanded ? 'text-lg sm:text-2xl' : 'text-sm sm:text-lg')}>{item.title}</p>
                        {item.subtitle && <p className="truncate text-xs text-white/90 sm:text-sm [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">{item.subtitle}</p>}
                    </div>
                    <Link href={item.href} aria-label={item.linkLabel}
                          className="absolute right-3 top-3 z-20 grid size-11 place-items-center rounded-full bg-white text-[#0F172A] shadow-md ring-1 ring-black/10 transition-colors hover:bg-[#F3E4D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3B48C] sm:right-4 sm:top-4">
                        <ArrowUpRight className="size-5" aria-hidden="true"/>
                    </Link>
                </motion.li>;
            })}
        </ul>
    </LayoutGroup>;
}

export default FluidExpandingGrid;
