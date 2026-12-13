'use client';

import {useCallback, useState, useSyncExternalStore} from 'react';
import dynamic from 'next/dynamic';
import {useTranslations} from 'next-intl';
import {useQuery} from '@tanstack/react-query';
import {Bell} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover';
import {getSessionCustomer, useSignedIn} from '@/features/authentication/session-store';
import {buyerNoticesAction} from './buyer-notices-actions';
import {dismissedKey, parseDismissed} from './buyer-notices.mjs';

/** La pila trae el arrastre de `motion`: se descarga al abrir la campana, no con cada página. */
const BuyerNoticesPile = dynamic(() => import('./buyer-notices-pile').then(module => module.BuyerNoticesPile), {
    loading: () => <div className="h-72 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" role="status" aria-busy="true"/>,
});

/** Cada cuánto se consultan los avisos con la pestaña visible. */
const POLL_MS = 60_000;
const EVENT = 'calzarte:notices-dismissed';

function subscribe(listener: () => void) {
    window.addEventListener(EVENT, listener);
    window.addEventListener('storage', listener);
    return () => { window.removeEventListener(EVENT, listener); window.removeEventListener('storage', listener); };
}
function readRaw(key: string | null) {
    try { return key ? window.localStorage.getItem(key) : null; } catch { return null; }
}

/** Avisos descartados de la cuenta; se comparten entre pestañas. */
function useDismissed() {
    const key = dismissedKey(getSessionCustomer());
    const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => null);
    const save = useCallback((ids: string[]) => {
        if (!key) return;
        try { window.localStorage.setItem(key, JSON.stringify(ids.slice(-200))); } catch { /* sin almacenamiento: vuelven a aparecer */ }
        window.dispatchEvent(new Event(EVENT));
    }, [key]);
    return [parseDismissed(raw), save] as const;
}

/** Campana del encabezado (ECOMM-213): avisos de los pedidos y de la cuenta. Solo con sesión. */
export function BuyerNoticesBell() {
    const t = useTranslations('BuyerNotices');
    const signedIn = useSignedIn() === true;
    const [open, setOpen] = useState(false);
    const [dismissed, saveDismissed] = useDismissed();
    const result = useQuery({queryKey: ['buyer-notices', getSessionCustomer() ?? ''], queryFn: () => buyerNoticesAction(), enabled: signedIn, refetchInterval: POLL_MS});
    if (!signedIn) return null;
    const all = result.data ?? [];
    const notices = all.filter(notice => !dismissed.includes(notice.id));
    return <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={<Button variant="ghost" size="icon" className="relative"/>} aria-label={t('bell', {count: notices.length})}>
            <Bell className="size-5" aria-hidden="true"/>
            {notices.length > 0 && <span className="shopping-count" aria-hidden="true">{notices.length}</span>}
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} aria-label={t('title')} className="w-[min(24rem,calc(100vw-1.5rem))] gap-2 overflow-hidden" data-buyer-notices>
            {result.isError && !result.data
                ? <div role="alert" className="space-y-3"><p>{t('error')}</p><Button type="button" variant="outline" onClick={() => void result.refetch()}>{t('retry')}</Button></div>
                : <BuyerNoticesPile
                    notices={notices}
                    hiddenCount={all.length - notices.length}
                    onDismiss={id => saveDismissed([...dismissed, id])}
                    onDismissAll={() => saveDismissed([...dismissed, ...notices.map(notice => notice.id)])}
                    onRestore={() => saveDismissed(dismissed.filter(id => !all.some(notice => notice.id === id)))}
                    onNavigate={() => setOpen(false)}
                />}
        </PopoverContent>
    </Popover>;
}
