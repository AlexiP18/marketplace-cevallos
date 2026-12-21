'use client';

import {useState, type ReactNode} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {cn} from '@/lib/utils';
import {Link} from '@/platform/i18n/navigation';

export type AccordionPanel = {id: string; title: string; detail: string; image: string | null; href: string};

/**
 * ECOMM-227: acordeón de imágenes, del estilo «Interactive Image Accordion» de 21st.dev. El panel activo se abre al
 * pasar el cursor o al enfocarlo con el teclado; los demás quedan como franjas con su nombre en vertical. En el celular
 * las franjas se apilan con su nombre, sus modelos y su precio, y la primera queda abierta. Cada panel es un enlace.
 *
 * Frente al original: enlaces en lugar de divs, foco visible, transición de 300 ms (no 700), nombre siempre legible
 * sobre un degradado oscuro y sin imagen de reserva externa.
 */
export function InteractiveImageAccordion({panels, intro, label, defaultIndex = 0, className}: {
    panels: AccordionPanel[];
    intro: ReactNode;
    label: string;
    defaultIndex?: number;
    className?: string;
}) {
    const [active, setActive] = useState(Math.min(defaultIndex, Math.max(0, panels.length - 1)));
    return <div className={cn('grid items-center gap-8 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-12', className)}>
        <div className="min-w-0">{intro}</div>
        <ul aria-label={label} className="flex min-w-0 flex-col gap-3 md:h-[28rem] md:flex-row">
            {panels.map((panel, index) => {
                const open = index === active;
                return <li
                    key={panel.id}
                    data-open={open || undefined}
                    className={cn(
                        'relative min-w-0 overflow-hidden rounded-2xl bg-muted transition-[flex-grow,height] duration-300 ease-out motion-reduce:transition-none md:h-auto md:basis-0',
                        open ? 'h-72 md:grow-[5]' : 'h-16 md:grow',
                    )}
                    // ECOMM-245: solo con ratón. En táctil, abrir el panel haría que el primer toque no siga el enlace.
                    onPointerEnter={event => {if (event.pointerType === 'mouse') setActive(index);}}
                >
                    <Link href={panel.href} onFocus={() => setActive(index)} className="image-accordion-link group absolute inset-0 block">
                        {/* foto del servidor de imágenes en el tamaño del panel */}
                        {panel.image && <img src={panel.image} alt="" loading="lazy" decoding="async" className={cn('absolute inset-0 size-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none', open && 'max-md:object-bottom')}/>}
                        <span aria-hidden="true" className="image-accordion-shade absolute inset-0"/>
                        {open ? (
                            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
                                <span className="min-w-0">
                                    <span className="block text-xl font-semibold leading-tight text-white">{panel.title}</span>
                                    <span className="mt-1 block text-sm text-white/85">{panel.detail}</span>
                                </span>
                                <ArrowUpRight className="size-5 shrink-0 text-white" aria-hidden="true"/>
                            </span>
                        ) : (
                            <span className="absolute inset-0 flex items-center justify-between gap-3 px-5 md:items-end md:justify-center md:px-0 md:pb-6">
                                <span className="text-base font-semibold text-white md:[writing-mode:vertical-rl] md:rotate-180">{panel.title}</span>
                                <span className="text-sm text-white/85 md:sr-only">{panel.detail}</span>
                            </span>
                        )}
                    </Link>
                </li>;
            })}
        </ul>
    </div>;
}

export default InteractiveImageAccordion;
