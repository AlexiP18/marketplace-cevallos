'use client';

import {Suspense, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import {m, useSpring, useTransform, type MotionValue} from 'motion/react';
import {ArrowRight, Home, LifeBuoy, Package, Search, ShoppingBag, Store, type LucideIcon} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Link, usePathname, useRouter} from '@/platform/i18n/navigation';
import {highlightParts} from '@/lib/text-match.mjs';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {cn} from '@/lib/utils';
import {searchPages, suggestPage, type SitePage} from './not-found-model.mjs';

const HEADINGS = [38, -24, 112, 64, 196, 10, -70];
const TICKS = Array.from({length: 36}, (_, index) => index * 10);
const QUICK: Array<{key: 'search' | 'workshops' | 'orders' | 'help'; href: string; icon: LucideIcon}> = [
    {key: 'search', href: '/search', icon: ShoppingBag},
    {key: 'workshops', href: '/workshops', icon: Store},
    {key: 'orders', href: '/account/orders', icon: Package},
    {key: 'help', href: '/help', icon: LifeBuoy},
];

function Compass({angle}: {angle: MotionValue<number>}) {
    const rotate = useTransform(angle, value => `rotate(${value}deg)`);
    return (
        <svg aria-hidden="true" className="size-full overflow-visible" viewBox="0 0 200 200">
            <circle className="fill-card stroke-border" cx="100" cy="100" r="92" strokeWidth="1.5"/>
            <circle className="fill-muted stroke-border" cx="100" cy="100" r="74"/>
            {TICKS.map(tick => <line key={tick} className={tick % 90 === 0 ? 'stroke-foreground/60' : 'stroke-foreground/20'} strokeLinecap="round" strokeWidth={tick % 90 === 0 ? 2 : 1.25} transform={`rotate(${tick} 100 100)`} x1="100" x2="100" y1="12" y2={tick % 90 === 0 ? 22 : 18}/>)}
            <m.g style={{transform: rotate, transformOrigin: '100px 100px'}}>
                <path className="fill-primary" d="M100 48 L109 100 L91 100 Z"/>
                <path className="fill-foreground/30" d="M100 152 L109 100 L91 100 Z"/>
            </m.g>
            <circle className="fill-card stroke-foreground/40" cx="100" cy="100" r="6" strokeWidth="1.5"/>
        </svg>
    );
}

/** La ruta solo se conoce en el navegador: hasta entonces se muestra el mismo mensaje sin ella. */
function MissingPath({pages}: {pages: SitePage[]}) {
    const t = useTranslations('NotFound');
    const raw = usePathname();
    let path = raw;
    try { path = decodeURIComponent(raw); } catch { /* un % suelto en la dirección: se muestra tal cual */ }
    const suggestion = useMemo(() => suggestPage(path, pages), [path, pages]);
    return <>
        <p className="text-sm text-muted-foreground">{t('pathLabel')} <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground [overflow-wrap:anywhere]">{path.length > 90 ? `${path.slice(0, 90)}…` : path}</code></p>
        {suggestion && <Link href={suggestion.href} className="group inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-dashed border-input px-3 py-2 text-sm no-underline hover:bg-accent hover:no-underline" data-suggestion>
            <span className="shrink-0 text-muted-foreground">{t('didYouMean')}</span>
            <span className="min-w-0 font-semibold">{suggestion.title}</span>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true"/>
        </Link>}
    </>;
}

/**
 * Página 404 (ECOMM-213): brújula que sigue al cursor, la dirección que no existe, la página más parecida y un buscador.
 * El buscador siempre ofrece buscar en el catálogo, así que nunca termina sin salida.
 */
export function NotFoundView({pages, children}: {pages: SitePage[]; children?: ReactNode}) {
    const t = useTranslations('NotFound');
    const router = useRouter();
    const calm = useCalmMotion();
    const id = useId();
    const dial = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const [aim, setAim] = useState<'wander' | 'pointer' | 'search'>('wander');
    const angle = useSpring(HEADINGS[0], {stiffness: 90, damping: 9, mass: 0.8});
    const term = query.trim();
    const options = useMemo(() => term
        ? [...searchPages(term, pages), {title: t('searchCatalog', {query: term}), href: `/search?q=${encodeURIComponent(term)}`, section: ''}]
        : [], [pages, t, term]);

    // Sin nadie que la guíe, la aguja busca el norte unas vueltas y se queda quieta.
    useEffect(() => {
        if (calm || aim !== 'wander') return;
        let turn = 0;
        const timer = window.setInterval(() => {
            turn += 1;
            if (turn >= HEADINGS.length) { angle.set(0); window.clearInterval(timer); return; }
            angle.set(HEADINGS[turn]);
        }, 1800);
        return () => window.clearInterval(timer);
    }, [aim, angle, calm]);

    const pointTo = (x: number, y: number) => {
        const box = dial.current?.getBoundingClientRect();
        if (!box) return;
        const degrees = Math.atan2(y - (box.top + box.height / 2), x - (box.left + box.width / 2)) * 180 / Math.PI + 90;
        const current = angle.get();
        angle.set(current + ((((degrees - current) % 360) + 540) % 360) - 180);
    };
    const follow = (event: PointerEvent) => {
        if (calm || event.pointerType !== 'mouse' || aim === 'search') return;
        setAim('pointer');
        pointTo(event.clientX, event.clientY);
    };
    const focusSearch = () => {
        setAim('search');
        const box = input.current?.getBoundingClientRect();
        if (box && !calm) pointTo(box.left + 24, box.top + box.height / 2);
    };
    const keys = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') { setQuery(''); return; }
        if (!options.length) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setActive(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            router.push(options[Math.min(active, options.length - 1)].href);
        }
    };

    return (
        <section className="mx-auto w-full max-w-5xl rounded-2xl border bg-card text-card-foreground shadow-xs" onPointerMove={follow} onPointerLeave={() => { if (aim === 'pointer') setAim('wander'); }}>
            <div className="grid items-center gap-8 px-5 py-8 sm:px-10 sm:py-12 md:grid-cols-[240px_minmax(0,1fr)] md:gap-12">
                <div ref={dial} className="mx-auto w-36 sm:w-48 md:w-full"><Compass angle={angle}/></div>
                <div className="min-w-0 space-y-4">
                    <div className="space-y-3">
                        <p className="font-mono text-sm font-semibold text-primary">{t('eyebrow')}</p>
                        <h1 className="text-balance font-display text-4xl font-bold tracking-tight sm:text-5xl">{t('title')}</h1>
                        <p className="max-w-prose text-pretty text-muted-foreground">{t('message')}</p>
                    </div>
                    <Suspense fallback={null}><MissingPath pages={pages}/></Suspense>
                    <div className="relative">
                        <label htmlFor={`${id}-search`} className="mb-2 block text-sm font-medium">{t('searchLabel')}</label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true"/>
                            <Input
                                ref={input} id={`${id}-search`} value={query} placeholder={t('searchPlaceholder')} autoComplete="off" className="h-11 ps-9"
                                role="combobox" aria-autocomplete="list" aria-controls={`${id}-list`} aria-expanded={options.length > 0}
                                aria-activedescendant={options.length ? `${id}-option-${Math.min(active, options.length - 1)}` : undefined}
                                onChange={event => { setQuery(event.target.value); setActive(0); }}
                                onFocus={focusSearch} onBlur={() => setAim('wander')} onKeyDown={keys}
                            />
                        </div>
                        <ul id={`${id}-list`} role="listbox" aria-label={t('searchLabel')} className={cn('mt-2 rounded-xl border bg-popover p-1', !options.length && 'hidden')}>
                            {options.map((option, index) => <li
                                key={option.href} id={`${id}-option-${index}`} role="option" aria-selected={index === active}
                                className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm', index === active && 'bg-accent text-accent-foreground')}
                                onPointerDown={event => event.preventDefault()} onClick={() => router.push(option.href)} onMouseEnter={() => setActive(index)}
                            >
                                {option.section
                                    ? <span className="min-w-0 flex-1 break-words font-medium">{highlightParts(option.title, term).map((part, at) => part.hit ? <mark key={at} className="rounded-sm bg-warning/25 text-inherit">{part.text}</mark> : <span key={at}>{part.text}</span>)}</span>
                                    : <span className="flex min-w-0 flex-1 items-center gap-2 font-medium"><Search className="size-4 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{option.title}</span></span>}
                                {option.section && <span className="shrink-0 text-xs text-muted-foreground">{option.section}</span>}
                            </li>)}
                        </ul>
                    </div>
                    <Button nativeButton={false} render={<Link href="/"/>} size="lg" className="min-h-11"><Home className="size-4" aria-hidden="true"/>{t('goHome')}</Button>
                </div>
            </div>
            <nav aria-label={t('quickLinksLabel')} className="border-t bg-muted/40 px-5 py-6 sm:px-10">
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {QUICK.map(({key, href, icon: Icon}) => <li key={key}>
                        <Link href={href} className="group flex h-full items-start gap-3 rounded-xl border bg-card p-3 no-underline transition-colors hover:border-primary hover:no-underline">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary" aria-hidden="true"><Icon className="size-4"/></span>
                            <span className="min-w-0"><span className="block text-sm font-semibold">{t(`quick.${key}.title`)}</span><span className="mt-0.5 block text-xs text-muted-foreground">{t(`quick.${key}.description`)}</span></span>
                        </Link>
                    </li>)}
                </ul>
                {children}
            </nav>
        </section>
    );
}
