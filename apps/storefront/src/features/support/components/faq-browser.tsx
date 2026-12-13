'use client';

import {useEffect, useId, useMemo, useRef, useState, type ReactNode} from 'react';
import {Accordion as AccordionPrimitive} from '@base-ui/react/accordion';
import {AnimatePresence, m} from 'motion/react';
import {Check, Link as LinkIcon, Plus, Search, X} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {highlightParts} from '@/lib/text-match.mjs';
import {searchFaqs, topicOf, type AudienceFaq} from '../faq-search';

function Marked({text, query}: {text: string; query: string}) {
    return <>{highlightParts(text, query).map((part, index) => part.hit
        ? <mark key={index} className="rounded-sm bg-warning/25 px-px text-foreground">{part.text}</mark>
        : <span key={index}>{part.text}</span>)}</>;
}

/** Copia el enlace directo a una pregunta; si el navegador no lo deja, lo dice en lugar de fingir que copió. */
function CopyLink({id}: {id: string}) {
    const t = useTranslations('Support');
    const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);
    const copy = async () => {
        const hash = `#faq-${id}`;
        window.history.replaceState(window.history.state, '', hash);
        try {
            await navigator.clipboard.writeText(window.location.href);
            setState('copied');
        } catch { setState('failed'); }
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setState('idle'), 2400);
    };
    return <button type="button" onClick={copy} className="-ms-2 inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
        {state === 'copied' ? <Check className="size-3.5 text-success" aria-hidden="true"/> : <LinkIcon className="size-3.5" aria-hidden="true"/>}
        <span aria-live="polite">{t(state === 'copied' ? 'linkCopied' : state === 'failed' ? 'linkFailed' : 'copyLink')}</span>
    </button>;
}

/**
 * Preguntas frecuentes con búsqueda y temas (ECOMM-213, de «FAQ» de devl.dev). Las respuestas cerradas siguen en la
 * página (`hiddenUntilFound`): las encuentran los buscadores y el «Buscar en la página» del navegador.
 */
export function FaqBrowser({faqs, children}: {faqs: AudienceFaq[]; children?: ReactNode}) {
    const t = useTranslations('Support');
    const calm = useCalmMotion();
    const id = useId();
    const [topic, setTopic] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState<string[]>([]);
    const listRef = useRef<HTMLDivElement>(null);
    const topics = useMemo(() => [...new Map(faqs.map(faq => [topicOf(faq), faq])).values()], [faqs]);
    const matches = useMemo(() => searchFaqs(faqs, query, null), [faqs, query]);
    const visible = useMemo(() => searchFaqs(faqs, query, topic), [faqs, query, topic]);
    const audienceLabel = {buyer: t('buyers'), seller: t('sellers')};

    // Un enlace a una pregunta (#faq-12) la abre y lleva la página hasta ella.
    useEffect(() => {
        const target = decodeURIComponent(window.location.hash.match(/^#faq-(.+)$/)?.[1] ?? '');
        if (!target || !faqs.some(faq => faq.id === target)) return;
        setOpen([target]);
        const frame = window.requestAnimationFrame(() => listRef.current?.querySelector(`[data-faq="${CSS.escape(target)}"]`)?.scrollIntoView({block: 'center'}));
        return () => window.cancelAnimationFrame(frame);
    }, [faqs]);

    const topicButton = (key: string | null, label: string, count: number) => <button
        key={key ?? 'all'}
        type="button"
        aria-pressed={topic === key}
        onClick={() => setTopic(key)}
        className={cn('flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-full border px-4 text-left text-sm font-medium transition-colors lg:w-full lg:rounded-lg lg:border-transparent lg:px-3',
            topic === key ? 'border-primary bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}
    >
        <span>{label}</span><span className="font-mono text-xs tabular-nums">{count}</span>
    </button>;

    return <div className="grid gap-8 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0 lg:sticky lg:top-40 lg:-mx-1 lg:max-h-[calc(100vh-11rem)] lg:self-start lg:overflow-y-auto lg:px-1 lg:pb-2">
            <div className="relative">
                <label htmlFor={`${id}-search`} className="mb-2 block text-sm font-medium">{t('searchLabel')}</label>
                <Search className="pointer-events-none absolute bottom-3.5 left-3 size-4 text-muted-foreground" aria-hidden="true"/>
                <Input id={`${id}-search`} type="search" value={query} placeholder={t('searchPlaceholder')} className="h-11 bg-card ps-9 pe-11 [&::-webkit-search-cancel-button]:appearance-none"
                       onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setQuery(''); }}/>
                {query && <button type="button" onClick={() => setQuery('')} aria-label={t('clearSearch')} className="absolute right-1 bottom-1 grid size-9 place-items-center rounded-md text-muted-foreground hover:text-foreground"><X className="size-4" aria-hidden="true"/></button>}
            </div>
            <p className="sr-only" role="status">{query.trim() ? t('searchResults', {count: visible.length}) : ''}</p>
            <div role="group" aria-label={t('topics')} className="mt-4 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:thin] lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
                {topicButton(null, t('allTopics'), matches.length)}
                {(['buyer', 'seller'] as const).map(audience => {
                    const own = topics.filter(faq => faq.audience === audience);
                    return own.length > 0 && <div key={audience} className="contents">
                        <p className="hidden px-3 pt-4 pb-1 text-xs font-semibold text-muted-foreground lg:block">{audienceLabel[audience]}</p>
                        {own.map(faq => topicButton(topicOf(faq), faq.category, matches.filter(item => topicOf(item) === topicOf(faq)).length))}
                    </div>;
                })}
            </div>
            {children && <div className="mt-8 hidden lg:block">{children}</div>}
        </div>
        <div className="min-w-0" ref={listRef}>
            <AccordionPrimitive.Root hiddenUntilFound value={open} onValueChange={value => setOpen(value as string[])}>
                <AnimatePresence initial={false}>
                    {visible.map((faq, index) => {
                        const previous = visible[index - 1];
                        const newAudience = previous?.audience !== faq.audience;
                        const newTopic = newAudience || previous.category !== faq.category;
                        return <m.div key={faq.id} id={`faq-${faq.id}`} data-faq={faq.id} className="scroll-mt-48" initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0, transition: {duration: 0}}} transition={{duration: calm ? 0 : 0.2}}>
                            {newAudience && <h2 className={cn('font-display text-2xl font-bold', index > 0 && 'pt-14')}>{audienceLabel[faq.audience]}</h2>}
                            {newTopic && <h3 className={cn('border-b pb-3 text-sm font-semibold text-primary', newAudience ? 'pt-5' : 'pt-10')}>{faq.category}</h3>}
                            <AccordionPrimitive.Item value={faq.id} className="border-b">
                                <AccordionPrimitive.Header render={<h4/>}>
                                    <AccordionPrimitive.Trigger className="group/trigger flex w-full items-center gap-4 rounded-md py-5 text-left">
                                        <span className="min-w-0 flex-1 text-pretty font-medium leading-snug"><Marked text={faq.question} query={query}/></span>
                                        <span className="grid size-7 shrink-0 place-items-center rounded-full border bg-card text-muted-foreground transition-[rotate,background-color,color] duration-200 group-hover/trigger:text-foreground group-data-[panel-open]/trigger:rotate-45 group-data-[panel-open]/trigger:border-primary group-data-[panel-open]/trigger:bg-primary group-data-[panel-open]/trigger:text-primary-foreground" aria-hidden="true"><Plus className="size-4"/></span>
                                    </AccordionPrimitive.Trigger>
                                </AccordionPrimitive.Header>
                                <AccordionPrimitive.Panel className="h-(--accordion-panel-height) overflow-hidden transition-[height,opacity] duration-250 ease-out data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0">
                                    <div className="space-y-2 pb-5 sm:pe-11">
                                        <p className="max-w-prose whitespace-pre-line text-pretty leading-relaxed text-muted-foreground"><Marked text={faq.answer} query={query}/></p>
                                        <CopyLink id={faq.id}/>
                                    </div>
                                </AccordionPrimitive.Panel>
                            </AccordionPrimitive.Item>
                        </m.div>;
                    })}
                </AnimatePresence>
            </AccordionPrimitive.Root>
            {!visible.length && <div className="flex min-h-72 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-6 py-12 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground" aria-hidden="true"><Search className="size-5"/></span>
                <p className="mt-2 break-words font-semibold">{faqs.length ? t('nothingFound', {query: query.trim()}) : t('empty')}</p>
                {faqs.length > 0 && <>
                    <p className="max-w-xs text-sm text-muted-foreground">{t('nothingFoundHint')}</p>
                    <Button type="button" variant="outline" className="mt-3" onClick={() => { setQuery(''); setTopic(null); }}>{t('showAll')}</Button>
                </>}
            </div>}
            {children && <div className="mt-10 lg:hidden">{children}</div>}
        </div>
    </div>;
}
