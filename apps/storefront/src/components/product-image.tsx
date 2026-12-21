'use client';

import {useState} from 'react';
import Image, {type ImageProps} from 'next/image';
import {Footprints} from 'lucide-react';
import {cn} from '@/lib/utils';

/**
 * ECOMM-165: foto de un producto que, si no carga (por ejemplo, la borraron de la cuenta de Cloudinary del taller),
 * muestra un icono de calzado en lugar de una imagen rota. Con `fill`, el icono ocupa el contenedor.
 */
export function ProductImage({className, alt, onError, ...props}: ImageProps) {
    const src = typeof props.src === 'string' ? props.src : '';
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    if (failedSrc !== null && failedSrc === src) {
        const size = props.fill ? undefined : {width: Number(props.width) || undefined, height: Number(props.height) || undefined};
        // Con `alt=""` la foto era decorativa (el nombre ya está al lado): el icono también lo es.
        const label = alt ? {role: 'img', 'aria-label': alt} : {'aria-hidden': true};
        return <span {...label} data-image-fallback style={size}
                     className={cn('grid place-items-center bg-muted text-muted-foreground', props.fill && 'absolute inset-0', className)}>
            <Footprints className="size-1/3 min-h-5 min-w-5" aria-hidden="true"/>
        </span>;
    }
    return <Image {...props} alt={alt} className={className} onError={event => { setFailedSrc(src); onError?.(event); }}/>;
}
