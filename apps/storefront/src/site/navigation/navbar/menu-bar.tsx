'use client';

import {useEffect, useRef, useState, type ReactNode} from 'react';
import {nextMenuBarState} from './menu-bar-scroll.mjs';

/**
 * Barra de menús del encabezado (ECOMM-115): se esconde al bajar y reaparece al subir.
 *
 * La barra cuelga del encabezado fijo (`position: absolute`) y se desliza detrás de la fila del buscador, así que
 * esconderla no cambia la altura de la página: no hay saltos de contenido ni rebotes del desplazamiento. Un espaciador
 * con su misma altura (`--menu-bar-height`) deja libre el contenido al inicio. Sigue visible mientras tiene el foco del
 * teclado o un menú desplegable abierto, para no perder el teclado ni el selector de idioma.
 */
export function MenuBar({children}: {children: ReactNode}) {
    const ref = useRef<HTMLDivElement>(null);
    const state = useRef({hidden: false, anchorY: 0});
    const [hidden, setHidden] = useState(false);

    useEffect(() => {
        const bar = ref.current;
        if (!bar) return;
        const resize = new ResizeObserver(() => document.documentElement.style.setProperty('--menu-bar-height', `${bar.offsetHeight}px`));
        resize.observe(bar);
        state.current = {hidden: false, anchorY: window.scrollY};
        let frame = 0;
        const update = () => {
            frame = 0;
            const next = nextMenuBarState({...state.current, y: window.scrollY});
            // Solo el foco del teclado la retiene: tras un clic, el enlace conserva el foco y la barra no se escondería más.
            const active = document.activeElement;
            const busy = (active && bar.contains(active) && active.matches(':focus-visible')) || bar.querySelector('[aria-expanded="true"]');
            state.current = busy ? {hidden: false, anchorY: next.anchorY} : next;
            setHidden(state.current.hidden);
        };
        const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
        window.addEventListener('scroll', onScroll, {passive: true});
        return () => {
            window.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(frame);
            resize.disconnect();
        };
    }, []);

    const show = () => {
        state.current = {...state.current, hidden: false};
        setHidden(false);
    };

    return <div ref={ref} className="header-menubar" data-hidden={hidden ? '' : undefined} onFocus={show}>{children}</div>;
}
