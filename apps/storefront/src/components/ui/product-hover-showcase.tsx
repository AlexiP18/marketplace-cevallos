'use client';

import {ArrowRight} from 'lucide-react';
import {AnimatePresence, m} from 'motion/react';
import {type CSSProperties, type KeyboardEvent, useEffect, useId, useRef, useState} from 'react';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {shuffle} from '@/lib/shuffle';
import {cn} from '@/lib/utils';
import {Link} from '@/platform/i18n/navigation';

/** Miniaturas a la vista: dos filas de 3 en el celular, una de 6 desde `sm`. */
const SHOWN = 6;

export interface ShowcaseProduct {
    id: string;
    name: string;
    description: string;
    price: string;
    image: string;
    thumbnail: string;
    href: string;
}

/**
 * ECOMM-229: vitrina de modelos del taller, del estilo «Product Hover Showcase» de 21st.dev, con `motion` en lugar de
 * framer-motion. Los modelos llegan del servidor y se barajan al cargar. Pasar el cursor o el foco por una miniatura la
 * muestra en grande; las flechas, Inicio y Fin recorren las miniaturas. Sin enlace de referido ni flotación en bucle.
 */
export function ProductHoverShowcase({products, accent, labels, className}: {
    products: ShowcaseProduct[];
    accent: string;
    /** `model` lleva `{n}` y `{total}`: «Modelo {n} de {total}». */
    labels: {region: string; tablist: string; view: string; model: string};
    className?: string;
}) {
    const calm = useCalmMotion();
    const uid = useId();
    const [items, setItems] = useState(() => products.slice(0, SHOWN));
    const [active, setActive] = useState(0);
    const tabs = useRef<Array<HTMLButtonElement | null>>([]);
    useEffect(() => { setItems(shuffle(products).slice(0, SHOWN)); setActive(0); }, [products]);
    const product = items[active] ?? items[0];
    if (!product) return null;
    const [first, ...rest] = product.name.split(' ');

    const onKeyDown = (event: KeyboardEvent, index: number) => {
        const keys: Record<string, number> = {ArrowRight: (index + 1) % items.length, ArrowLeft: (index - 1 + items.length) % items.length, Home: 0, End: items.length - 1};
        if (!(event.key in keys)) return;
        event.preventDefault();
        setActive(keys[event.key]);
        tabs.current[keys[event.key]]?.focus();
    };

    return <section aria-label={labels.region} data-product-showcase className={cn('relative isolate overflow-hidden rounded-2xl border bg-muted/40 sm:rounded-3xl', className)} style={{'--showcase-accent': accent} as CSSProperties}>
        <div aria-hidden="true" className="pointer-events-none absolute -top-20 left-1/2 -z-10 size-80 -translate-x-1/2 rounded-full bg-(--showcase-accent) opacity-15 blur-3xl dark:opacity-20"/>
        <div className="flex flex-col justify-between gap-4 p-5 sm:p-7 md:flex-row md:items-start">
            <div className="min-w-0 max-w-md">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{labels.model.replace('{n}', String(active + 1)).replace('{total}', String(items.length))}</p>
                <AnimatePresence mode="wait" initial={false}>
                    <m.div key={product.id} initial={{opacity: 0, y: calm ? 0 : 6}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: calm ? 0 : -6}} transition={{duration: 0.22, ease: 'easeOut'}}>
                        <p className="mt-1 text-3xl font-black uppercase leading-[0.95] tracking-tight break-words sm:text-5xl" aria-live="polite">
                            <span className="block">{first}</span>
                            {rest.length > 0 && <span className="block font-medium text-muted-foreground">{rest.join(' ')}</span>}
                        </p>
                        {product.description && <p className="mt-3 line-clamp-3 max-w-sm text-sm leading-relaxed text-muted-foreground">{product.description}</p>}
                    </m.div>
                </AnimatePresence>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-4 sm:gap-6">
                <AnimatePresence mode="wait" initial={false}>
                    <m.p key={`${product.id}-price`} className="text-2xl font-light tabular-nums tracking-tight sm:text-4xl" initial={{opacity: 0, y: calm ? 0 : 4}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: calm ? 0 : -4}} transition={{duration: 0.2}}>{product.price}</m.p>
                </AnimatePresence>
                <Link href={product.href} className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-foreground px-5 text-sm font-semibold text-background transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    {labels.view}<span className="sr-only">: {product.name}</span>
                    <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true"/>
                </Link>
            </div>
        </div>
        <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${active}`} className="relative flex h-60 w-full items-center justify-center overflow-hidden sm:h-80 md:h-96">
            <div aria-hidden="true" className="absolute bottom-4 left-1/2 h-6 w-2/3 -translate-x-1/2 rounded-full bg-foreground/5 blur-lg"/>
            <AnimatePresence mode="wait" initial={false}>
                <m.div key={product.id} className="relative flex h-full w-full items-center justify-center px-4" initial={{opacity: 0, scale: calm ? 1 : 0.97, x: calm ? 0 : 16}} animate={{opacity: 1, scale: 1, x: 0}} exit={{opacity: 0, scale: calm ? 1 : 0.97, x: calm ? 0 : -16}} transition={{duration: 0.3, ease: [0.16, 1, 0.3, 1]}}>
                    {/* La foto del servidor de imágenes ya viene en su medida. */}
                    <img src={product.image} alt={product.name} className="pointer-events-none max-h-[92%] w-auto max-w-full select-none rounded-2xl object-contain" loading="eager"/>
                </m.div>
            </AnimatePresence>
        </div>
        <div className="px-3 pt-4 pb-3 sm:px-6 sm:pb-6">
            <div role="tablist" aria-label={labels.tablist} className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
                {items.map((item, index) => {
                    const selected = index === active;
                    return <button
                        key={item.id}
                        ref={element => { tabs.current[index] = element; }}
                        id={`${uid}-tab-${index}`}
                        role="tab"
                        type="button"
                        aria-selected={selected}
                        aria-controls={`${uid}-panel`}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setActive(index)}
                        onMouseEnter={() => setActive(index)}
                        onFocus={() => setActive(index)}
                        onKeyDown={event => onKeyDown(event, index)}
                        className={cn('group relative flex min-w-0 flex-col items-center rounded-xl border p-2 transition-[background-color,border-color,transform,box-shadow] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-2.5', selected ? 'z-10 -translate-y-2 border-border bg-card shadow-lg sm:-translate-y-3' : 'border-transparent bg-card/50 hover:bg-card')}
                    >
                        {selected && <span aria-hidden="true" className="absolute -top-1 right-3 left-3 h-0.5 rounded-full bg-(--showcase-accent)"/>}
                        <span className="flex h-14 w-full items-center justify-center overflow-hidden rounded-lg sm:h-16">
                            <img src={item.thumbnail} alt="" className={cn('h-full w-auto object-contain transition-opacity duration-200', selected ? 'opacity-100' : 'opacity-80 group-hover:opacity-100')} loading="lazy"/>
                        </span>
                        <span className="mt-1 w-full truncate text-center text-xs font-semibold">{item.name}</span>
                        <span className="text-xs tabular-nums text-muted-foreground">{item.price}</span>
                    </button>;
                })}
            </div>
        </div>
    </section>;
}
