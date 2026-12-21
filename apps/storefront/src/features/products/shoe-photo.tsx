'use client';

import {useState, type CSSProperties} from 'react';
import Image from 'next/image';
import {Footprints} from 'lucide-react';
import type {ShoePhotoData} from './shoe-photos';

/**
 * Calzado apoyado en una línea (ECOMM-245). La foto llega entera y se coloca con el contorno medido en el servidor: los
 * márgenes blancos quedan fuera y la suela toca el borde inferior. Sin contorno, la foto se ve completa; si no carga,
 * un icono. Es decorativa: el nombre va en el texto que la acompaña. Por defecto carga enseguida, porque va en encabezados;
 * `lazy` es para las que pueden quedar fuera de la vista.
 */
export function ShoePhoto({photo, sizes, lazy = false}: {photo: ShoePhotoData | null; sizes: string; lazy?: boolean}) {
    const [failed, setFailed] = useState(false);
    if (!photo || failed) return <span className="shoe-missing" data-image-fallback><Footprints className="size-10" aria-hidden="true"/></span>;
    const image = {src: photo.src, width: 640, height: Math.round(640 * photo.height / photo.width), sizes, loading: lazy ? 'lazy' as const : 'eager' as const, onError: () => setFailed(true)};
    if (!photo.box) return <Image {...image} alt="" className="shoe-scene"/>;
    const {ratio, width, left, top, brightness} = photo.box;
    // Un zapato bajo ocupa toda su columna; una bota, menos, para que los dos se vean a la misma escala.
    const size = Math.min(1, Math.max(.78, .5 + ratio * .22));
    return <span className="shoe" style={{'--shoe-ratio': ratio, '--shoe-size': size.toFixed(2)} as CSSProperties}>
        <Image {...image} alt="" style={{width: `${width}%`, left: `${left}%`, top: `${top}%`, filter: brightness > 1 ? `brightness(${brightness})` : undefined}}/>
    </span>;
}
