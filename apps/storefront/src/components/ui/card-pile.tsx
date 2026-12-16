'use client';

import {useRef, useState, type KeyboardEvent, type ReactNode} from 'react';
import {AnimatePresence, LazyMotion, domMax, m, type PanInfo} from 'motion/react';
import {AlertTriangle, Check, CheckCheck, CircleX, Info, X, type LucideIcon} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';

export type CardPileTone = 'info' | 'success' | 'warning' | 'destructive';

export interface CardPileItem {
    id: string;
    title: string;
    body: string;
    time?: string;
    tone: CardPileTone;
    /** Acción principal del aviso, por ejemplo un enlace al pedido. */
    action?: ReactNode;
}

export interface CardPileLabels {
    hint: string;
    dismiss: (title: string) => string;
    emptyTitle: string;
    emptyBody: string;
}

const TONES: Record<CardPileTone, {icon: LucideIcon; chip: string}> = {
    info: {icon: Info, chip: 'bg-info/12 text-info'},
    success: {icon: Check, chip: 'bg-success/12 text-success'},
    warning: {icon: AlertTriangle, chip: 'bg-warning/14 text-warning'},
    destructive: {icon: CircleX, chip: 'bg-destructive/10 text-destructive'},
};
const VISIBLE = 3;
const SWIPE = 90;

/**
 * Pila de avisos (ECOMM-213, de «Card Pile» de devl.dev). El de encima se descarta deslizándolo, con su botón o con
 * Suprimir. Quien la usa guarda cuáles se descartaron: aquí solo se apilan los que recibe.
 */
export function CardPile({items, labels, onDismiss, emptyAction, emptyArt, className}: {
    items: CardPileItem[]; labels: CardPileLabels; onDismiss: (item: CardPileItem) => void; emptyAction?: ReactNode; className?: string;
    /** ECOMM-229: dibujo del estado vacío en lugar de la marca de visto (la campana dormida de los avisos). */
    emptyArt?: ReactNode;
}) {
    const calm = useCalmMotion();
    const [direction, setDirection] = useState<1 | -1>(1);
    const stackRef = useRef<HTMLDivElement>(null);

    const dismiss = (item: CardPileItem, to: 1 | -1 = 1) => {
        const next = items[items.findIndex(entry => entry.id === item.id) + 1];
        const hadFocus = stackRef.current?.contains(document.activeElement);
        setDirection(to);
        onDismiss(item);
        // El foco pasa al aviso siguiente, o a la pila vacía: nunca se pierde en la página.
        if (hadFocus) window.requestAnimationFrame(() => (stackRef.current?.querySelector<HTMLElement>(next ? `[data-notice="${CSS.escape(next.id)}"]` : '[data-pile-empty]'))?.focus());
    };

    return (
        <LazyMotion features={domMax}>
            <div ref={stackRef} className={cn('relative h-[13.5rem] w-full', className)} data-card-pile={items.length}>
                <AnimatePresence custom={direction} initial={false}>
                    {items.slice(0, VISIBLE + 1).map((item, index) => {
                        const front = index === 0, hidden = index >= VISIBLE;
                        const {icon: Icon, chip} = TONES[item.tone];
                        return (
                            <m.div
                                key={item.id}
                                role="group"
                                aria-label={item.title}
                                data-notice={item.id}
                                inert={!front}
                                tabIndex={front ? 0 : -1}
                                className={cn('absolute inset-x-0 bottom-0 flex h-48 origin-top flex-col rounded-xl border bg-card p-4 text-card-foreground shadow-sm', front && 'cursor-grab touch-pan-y active:cursor-grabbing')}
                                style={{zIndex: 50 - index}}
                                custom={direction}
                                variants={{exit: (to: 1 | -1) => calm
                                    ? {opacity: 0, zIndex: 60, transition: {duration: 0.15}}
                                    : {x: to * 360, rotate: to * 14, opacity: 0, zIndex: 60, transition: {type: 'spring', stiffness: 420, damping: 40}}}}
                                initial={{y: -36, scale: 1 - (VISIBLE + 1) * 0.05, opacity: 0}}
                                animate={{y: hidden ? -30 : -index * 10, scale: 1 - index * 0.05, opacity: hidden ? 0 : 1, x: 0, rotate: 0}}
                                exit="exit"
                                transition={calm ? {duration: 0} : {type: 'spring', stiffness: 420, damping: 34}}
                                drag={front ? 'x' : false}
                                dragElastic={0.6}
                                dragSnapToOrigin
                                onDragEnd={(_: unknown, info: PanInfo) => {
                                    if (Math.abs(info.offset.x) > SWIPE || Math.abs(info.velocity.x) > 600) dismiss(item, info.offset.x > 0 ? 1 : -1);
                                }}
                                onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                                    if (event.target !== event.currentTarget || (event.key !== 'Delete' && event.key !== 'Backspace')) return;
                                    event.preventDefault();
                                    dismiss(item);
                                }}
                            >
                                <div className={cn('flex min-h-0 gap-3', index > 1 && 'opacity-0')}>
                                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', chip)} aria-hidden="true"><Icon className="size-4"/></span>
                                    <div className="min-w-0 flex-1">
                                        <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</p>
                                        {item.time && <p className="text-xs text-muted-foreground">{item.time}</p>}
                                        <p className="mt-1 line-clamp-3 break-words text-sm leading-snug text-muted-foreground">{item.body}</p>
                                    </div>
                                </div>
                                <div className={cn('mt-auto flex items-center justify-between gap-2 pt-2', index > 1 && 'opacity-0')}>
                                    {item.action ?? <span/>}
                                    <Button type="button" variant="ghost" size="icon" aria-label={labels.dismiss(item.title)} onClick={() => dismiss(item)}><X className="size-4" aria-hidden="true"/></Button>
                                </div>
                            </m.div>
                        );
                    })}
                </AnimatePresence>
                {!items.length && <div tabIndex={-1} data-pile-empty className="absolute inset-x-0 bottom-0 flex h-48 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed bg-muted/40 px-4 text-center">
                    {emptyArt ?? <span className="grid size-8 place-items-center rounded-full bg-success/12 text-success" aria-hidden="true"><CheckCheck className="size-4"/></span>}
                    <p className="text-sm font-semibold">{labels.emptyTitle}</p>
                    <p className="text-xs text-muted-foreground">{labels.emptyBody}</p>
                    {emptyAction}
                </div>}
            </div>
            {items.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{labels.hint}</p>}
        </LazyMotion>
    );
}
