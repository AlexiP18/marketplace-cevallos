'use client';

import {useEffect, useState} from 'react';
import {AnimatePresence, m} from 'motion/react';
import {Check, PackageCheck, ScanLine, Truck} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';

const STEPS = [
    {key: 'approved', icon: Check},
    {key: 'picking', icon: ScanLine},
    {key: 'shipped', icon: Truck},
    {key: 'delivered', icon: PackageCheck},
] as const;
/** El ejemplo muestra un pedido despachado: el tercer paso es el actual. */
const CURRENT = 2;
const BENEFITS = ['orders', 'addresses', 'favorites', 'reviews'] as const;
const ROTATE_MS = 6000;

/**
 * Panel del registro (ECOMM-213, de «Split Sign-up» de devl.dev): un ejemplo rotulado del seguimiento de un pedido y lo
 * que la cuenta ofrece. El original muestra citas de clientes; la tienda no tiene testimonios verificados y no los inventa.
 */
export function RegisterShowcase({workshops}: {workshops: string[]}) {
    const t = useTranslations('Auth');
    const calm = useCalmMotion();
    const [index, setIndex] = useState(0);
    const [manual, setManual] = useState(false);
    const [paused, setPaused] = useState(false);
    // Da una vuelta y se detiene; elegir una, señalar o enfocar el bloque también la detiene.
    useEffect(() => {
        if (calm || manual || paused || index === BENEFITS.length - 1) return;
        const timer = window.setTimeout(() => setIndex(current => current + 1), ROTATE_MS);
        return () => window.clearTimeout(timer);
    }, [calm, index, manual, paused]);
    const item = (key: typeof BENEFITS[number], props: {className?: string; 'aria-hidden'?: boolean}) => <div key={key} {...props} className={cn('col-start-1 row-start-1', props.className)}>
        <p className="text-balance font-display text-xl font-bold leading-snug lg:text-2xl">{t(`benefits.${key}.title`)}</p>
        <p className="mt-2 max-w-prose text-pretty text-sm text-muted-foreground">{t(`benefits.${key}.description`)}</p>
    </div>;

    return (
        <aside className="relative isolate flex flex-col justify-between gap-10 overflow-hidden border-t bg-muted/50 px-5 py-8 sm:px-10 lg:border-t-0 lg:border-l lg:py-12">
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]"/>
            <div className="mx-auto hidden w-full max-w-sm flex-1 flex-col justify-center lg:flex">
                <m.figure className="rounded-xl border bg-card p-5" initial={calm ? false : {y: 12}} animate={{y: 0}} transition={{duration: 0.4}}>
                    <figcaption className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold">{t('exampleTitle')}</span>
                        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{t('exampleBadge')}</span>
                    </figcaption>
                    <ol className="mt-4">
                        {STEPS.map(({key, icon: Icon}, step) => <li key={key} className="relative flex items-center gap-3 pb-4 last:pb-0">
                            {step < STEPS.length - 1 && <span aria-hidden="true" className={cn('absolute top-8 left-4 h-[calc(100%-2rem)] w-px', step < CURRENT ? 'bg-primary' : 'bg-input')}/>}
                            <span aria-hidden="true" className={cn('grid size-8 shrink-0 place-items-center rounded-full border', step <= CURRENT ? 'border-primary bg-primary text-primary-foreground' : 'border-dashed border-input text-muted-foreground')}><Icon className="size-4"/></span>
                            <span className={cn('text-sm', step === CURRENT ? 'font-semibold' : 'text-muted-foreground')}>{t(`exampleSteps.${key}`)}</span>
                        </li>)}
                    </ol>
                </m.figure>
                {workshops.length > 0 && <p className="mt-4 text-sm text-muted-foreground" data-register-workshops>{t('exampleWorkshops', {count: workshops.length, names: workshops.slice(0, 3).join(', ')})}</p>}
            </div>
            <div onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
                <div className="grid">
                    {BENEFITS.map(key => item(key, {className: 'invisible', 'aria-hidden': true}))}
                    <AnimatePresence initial={false}>
                        <m.div key={index} className="col-start-1 row-start-1" initial={{opacity: 0, y: calm ? 0 : 6}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: calm ? 0 : -6}} transition={{duration: 0.25}}>
                            {item(BENEFITS[index], {})}
                        </m.div>
                    </AnimatePresence>
                </div>
                <div className="mt-4 -ml-2 flex">
                    {BENEFITS.map((key, at) => <button key={key} type="button" aria-label={t('showBenefit', {title: t(`benefits.${key}.title`)})} aria-current={at === index || undefined}
                        onClick={() => { setManual(true); setIndex(at); }} className="group grid size-8 place-items-center rounded-full">
                        <span className={cn('h-2 rounded-full transition-[width,background-color] duration-200', at === index ? 'w-5 bg-primary' : 'w-2 bg-muted-foreground/60 group-hover:bg-foreground')}/>
                    </button>)}
                </div>
            </div>
        </aside>
    );
}
