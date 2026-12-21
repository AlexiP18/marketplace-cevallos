'use client';

import {useEffect, useRef, type ComponentProps} from 'react';

/**
 * Lista que se desplaza de lado y abre con su elemento actual a la vista (ECOMM-245). Solo mueve la lista, nunca la
 * página (`scrollIntoView` también desplazaría el documento), y solo cuando cambia el elemento actual: después, la
 * posición es de quien la usa.
 */
export function ScrollToCurrent({children, ...props}: ComponentProps<'ul'>) {
    const ref = useRef<HTMLUListElement>(null);
    const last = useRef<string | null>(null);
    useEffect(() => {
        const list = ref.current;
        const current = list?.querySelector<HTMLElement>('[aria-current="page"]') ?? null;
        const key = current?.getAttribute('href') ?? null;
        if (last.current === key) return;
        last.current = key;
        if (!list || !current || list.scrollWidth <= list.clientWidth) return;
        const box = current.getBoundingClientRect();
        const view = list.getBoundingClientRect();
        if (box.left >= view.left && box.right <= view.right) return;
        list.scrollLeft += box.left - view.left - (view.width - box.width) / 2;
    });
    return <ul ref={ref} {...props}>{children}</ul>;
}
