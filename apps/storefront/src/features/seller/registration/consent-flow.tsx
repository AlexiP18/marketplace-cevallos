'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AlertTriangle, ChevronLeft, ChevronRight, ScrollText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { LegalBlocks } from '@/features/legal/legal-document-view';
import type { LegalDocument } from '@/features/legal/types';
import type { LegalConsentInput } from '../types';

/**
 * ECOMM-134: al completar el registro, tres modales en orden: términos y condiciones, tratamiento de datos personales y
 * acuerdo de uso de datos (paginado). Cada uno tiene cabecera y pie fijos, y su casilla solo se habilita después de leer
 * el documento hasta el final. La hora en que se marca cada casilla se envía con el registro; el servidor guarda la
 * evidencia con la huella del texto.
 *
 * Los modales no se cierran con Escape ni al pulsar fuera: solo se avanza aceptando o se sale con «No acepto», que
 * pide confirmación porque borra el formulario.
 */
export function ConsentFlow({ documents, open, onAccepted, onDecline }: {
    documents: LegalDocument[];
    open: boolean;
    onAccepted: (consents: LegalConsentInput[]) => void;
    onDecline: () => void;
}) {
    const t = useTranslations('SellerRegistration');
    const locale = useLocale();
    const checkboxId = useId();
    const [index, setIndex] = useState(0);
    const [page, setPage] = useState(0);
    const [reachedEnd, setReachedEnd] = useState(false);
    const [confirmDecline, setConfirmDecline] = useState(false);
    const [acceptedAt, setAcceptedAt] = useState<Record<string, string>>({});
    const body = useRef<HTMLDivElement>(null);

    const document = documents[index];
    const pages = document?.pages ?? [];
    const lastPage = page >= pages.length - 1;
    const checked = Boolean(document && acceptedAt[document.code]);
    const canCheck = lastPage && reachedEnd;
    const isLastDocument = index === documents.length - 1;

    // Llegar al final del texto habilita la casilla; si cabe sin desplazarse, ya está leído.
    const measure = useCallback(() => {
        const element = body.current;
        if (element && element.scrollTop + element.clientHeight >= element.scrollHeight - 8) setReachedEnd(true);
    }, []);

    useEffect(() => {
        if (!open) return;
        setReachedEnd(false);
        if (body.current) body.current.scrollTop = 0;
        const frame = requestAnimationFrame(measure);
        return () => cancelAnimationFrame(frame);
    }, [open, index, page, measure]);

    if (!document) return null;

    function toggle(value: boolean) {
        setAcceptedAt(previous => {
            const next = { ...previous };
            if (value) next[document.code] = new Date().toISOString();
            else delete next[document.code];
            return next;
        });
    }

    function proceed() {
        if (!checked) return;
        if (!isLastDocument) {
            setIndex(index + 1);
            setPage(0);
            setConfirmDecline(false);
            return;
        }
        onAccepted(documents.map(item => ({ code: item.code, version: item.version, hash: item.hash, accepted: true, acceptedAt: acceptedAt[item.code] })));
    }

    return (
        <Dialog open={open} onOpenChange={() => { /* solo se cierra aceptando o con «No acepto» */ }}>
            <DialogContent showCloseButton={false} className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl" data-consent-document={document.code}>
                <header className="shrink-0 bg-primary px-5 py-4 text-primary-foreground">
                    <p className="text-xs font-medium opacity-90">{t('consentStep', { current: String(index + 1), total: String(documents.length) })}</p>
                    <DialogTitle className="flex items-center gap-2 text-lg font-bold uppercase tracking-wide sm:text-xl">
                        <ScrollText className="size-5 shrink-0" aria-hidden="true" />{document.title}
                    </DialogTitle>
                    <DialogDescription className="sr-only">{document.acceptLabel}</DialogDescription>
                </header>

                <div ref={body} onScroll={measure} className="min-h-0 flex-1 overflow-y-auto px-5 py-5" tabIndex={0} aria-label={document.title}>
                    {locale !== 'es' && <p className="mb-4 rounded-md border bg-muted/40 p-3 text-xs">{t('consentSpanishOnly')}</p>}
                    <LegalBlocks blocks={pages[page] ?? []} />
                </div>

                <footer className="shrink-0 space-y-3 border-t bg-muted/40 px-5 py-4">
                    {pages.length > 1 && (
                        <div className="flex items-center justify-between gap-2">
                            <Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                                <ChevronLeft className="size-4" aria-hidden="true" />{t('consentPrevious')}
                            </Button>
                            <p className="text-xs text-muted-foreground" aria-live="polite">{t('consentPage', { current: String(page + 1), total: String(pages.length) })}</p>
                            <Button type="button" variant="outline" size="sm" disabled={lastPage} onClick={() => setPage(page + 1)}>
                                {t('consentNext')}<ChevronRight className="size-4" aria-hidden="true" />
                            </Button>
                        </div>
                    )}

                    {lastPage && (
                        <div className="flex items-start gap-2">
                            <Checkbox id={checkboxId} checked={checked} disabled={!canCheck} onCheckedChange={value => toggle(value === true)} className="mt-0.5" />
                            <label htmlFor={checkboxId} className={`text-sm font-medium ${canCheck ? 'cursor-pointer text-primary' : 'text-muted-foreground'}`}>{document.acceptLabel}</label>
                        </div>
                    )}
                    {!canCheck && <p className="text-xs text-muted-foreground">{t(pages.length > 1 && !lastPage ? 'consentReadAllPages' : 'consentReadToEnd')}</p>}

                    {confirmDecline ? (
                        <div role="alert" className="space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                            <p className="flex items-start gap-2 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />{t('consentDeclineWarning')}</p>
                            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <Button type="button" variant="outline" onClick={() => setConfirmDecline(false)}>{t('consentDeclineBack')}</Button>
                                <Button type="button" variant="destructive" onClick={onDecline}>{t('consentDeclineConfirm')}</Button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <Button type="button" variant="outline" onClick={() => setConfirmDecline(true)}>{t('consentDecline')}</Button>
                            <Button type="button" disabled={!checked} onClick={proceed}>{t(isLastDocument ? 'consentFinish' : 'consentContinue')}</Button>
                        </div>
                    )}
                </footer>
            </DialogContent>
        </Dialog>
    );
}
