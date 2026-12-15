'use client';

import {useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {safeHtml} from '@/lib/safe-html';

/**
 * ECOMM-225: descripción de la ficha con altura máxima. Si el texto no cabe, se desplaza dentro de su área: el área se
 * alcanza con el teclado, tiene nombre para el lector de pantalla y un degradado abajo avisa que hay más texto.
 */
export function ProductDescription({html}: {html: string}) {
    const t = useTranslations('Product');
    const area = useRef<HTMLDivElement>(null);
    const [overflow, setOverflow] = useState(false);
    const [atEnd, setAtEnd] = useState(false);
    useEffect(() => {
        const element = area.current;
        if (!element) return;
        const measure = () => {
            setOverflow(element.scrollHeight > element.clientHeight + 1);
            setAtEnd(element.scrollTop + element.clientHeight >= element.scrollHeight - 2);
        };
        measure();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(element);
        if (element.firstElementChild) observer?.observe(element.firstElementChild);
        element.addEventListener('scroll', measure, {passive: true});
        return () => { observer?.disconnect(); element.removeEventListener('scroll', measure); };
    }, [html]);
    return <div className="relative" data-product-description>
        <div ref={area} className="product-description max-h-72 max-w-none overflow-y-auto overscroll-contain pr-2 text-sm leading-relaxed text-muted-foreground [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            {...(overflow ? {tabIndex: 0, role: 'region', 'aria-label': t('descriptionLabel')} : {})}>
            <div dangerouslySetInnerHTML={{__html: safeHtml(html)}}/>
        </div>
        {overflow && !atEnd && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent" data-description-fade/>}
    </div>;
}
