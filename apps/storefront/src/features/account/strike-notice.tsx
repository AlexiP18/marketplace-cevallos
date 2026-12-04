'use client';

import {useEffect, useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {ShieldAlert} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Link} from '@/platform/i18n/navigation';
import {getSessionCustomer, useSignedIn} from '@/features/authentication/session-store';
import {appealHref, freshStrikes, nextSeen, strikeSeenKey} from './strike-notice-model.mjs';
import {strikeNoticeAction, type StrikeNoticeData} from './strike-notice-actions';

/** Cada cuánto se consulta si hay strikes nuevos mientras la tienda está abierta. */
const POLL_MS = 30_000;

function readSeen(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
function writeSeen(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* sin almacenamiento: dura esta carga */ } }

/**
 * Revisión del 2026-12-04: cuando un taller registra un strike al cliente, la tienda lo avisa en un modal sin recargar:
 * taller, pedido, motivo, cuántos strikes tiene y la opción de apelar (reclamo «El strike del taller es injusto», que
 * decide el GAD Cevallos). Lo registrado con la tienda cerrada se avisa al volver a entrar, una vez por strike y cuenta.
 */
export function StrikeNotice() {
    const t = useTranslations('Account');
    const locale = useLocale();
    const signedIn = useSignedIn() === true;
    const [data, setData] = useState<StrikeNoticeData | null>(null);
    const [strikes, setStrikes] = useState<StrikeNoticeData['strikes']>([]);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!signedIn) return;
        let cancelled = false;
        const check = async (initial: boolean) => {
            if (document.hidden && !initial) return;
            const key = strikeSeenKey(getSessionCustomer());
            if (!key) return;
            const result = await strikeNoticeAction();
            if (cancelled || !result) return;
            const seen = readSeen(key);
            const fresh = freshStrikes(result.strikes, seen);
            const latest = nextSeen(result.strikes, seen);
            if (latest) writeSeen(key, latest);
            if (fresh.length) { setData(result); setStrikes(fresh); setOpen(true); }
        };
        void check(true);
        const timer = window.setInterval(() => void check(false), POLL_MS);
        return () => { cancelled = true; window.clearInterval(timer); };
    }, [signedIn]);

    if (!data || !strikes.length) return null;
    const date = (value: string) => new Date(value).toLocaleString(locale, {dateStyle: 'medium', timeStyle: 'short'});
    const single = strikes.length === 1 ? strikes[0] : null;
    return <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg" data-strike-notice>
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><ShieldAlert className="size-5 shrink-0 text-destructive" aria-hidden="true"/>{t('strikeNoticeTitle', {count: strikes.length})}</DialogTitle>
                <DialogDescription>{t('strikeNoticeLevel', {active: data.active, max: data.max, remaining: data.remaining})}</DialogDescription>
            </DialogHeader>
            <ul className="max-h-[50vh] space-y-3 overflow-y-auto">
                {strikes.map(strike => <li key={strike.id} className="space-y-1.5 rounded-lg border border-destructive/40 p-3 text-sm">
                    <p className="font-semibold">{strike.categoryLabel}</p>
                    <p className="whitespace-pre-line">{strike.reason}</p>
                    <p className="text-xs text-muted-foreground">
                        {date(strike.createdAt)} · {t('reputationFrom', {workshop: strike.workshopName})}
                        {strike.orderCode && <> · {t('reputationOrder', {code: strike.orderCode})}</>}
                    </p>
                    {!single && strike.orderCode && <Link href={appealHref(strike)} className="inline-block text-sm font-medium underline underline-offset-4" onClick={() => setOpen(false)}>{t('strikeNoticeAppeal')}</Link>}
                </li>)}
            </ul>
            <p className="text-sm text-muted-foreground">{t('strikeNoticeAppealHelp')}</p>
            <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>{t('strikeNoticeDismiss')}</Button>
                {single?.orderCode
                    ? <Button render={<Link href={appealHref(single)} onClick={() => setOpen(false)}/>}>{t('strikeNoticeAppeal')}</Button>
                    : <Button render={<Link href="/account/reputation" onClick={() => setOpen(false)}/>}>{t('strikeNoticeView')}</Button>}
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
