'use client';

import {useEffect, useId, useState, useTransition} from 'react';
import {useTranslations} from 'next-intl';
import {MessageSquareWarning} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {CLAIM_TEXT_LIMITS, type ClaimCategory} from '@/features/account/reputation';
import {submitClaimAction} from './actions';

// 16 px en pantallas táctiles: con menos, Safari acerca la página al tocar el campo.
const field = 'mt-1 block w-full min-w-0 rounded-md border bg-background px-3 text-base md:pointer-fine:text-sm';

/**
 * ECOMM-173: reclamo del cliente a un taller por un pedido (el código del pedido del taller). Puede pedir un strike
 * para el taller; lo decide el GAD Cevallos al revisar el caso.
 */
export function ClaimDialog({categories, orderCode = '', category = '', defaultOpen = false, label, variant = 'outline'}: {
    categories: ClaimCategory[];
    orderCode?: string;
    category?: string;
    defaultOpen?: boolean;
    label?: string;
    variant?: 'outline' | 'default' | 'ghost';
}) {
    const t = useTranslations('Account');
    const id = useId();
    const [open, setOpen] = useState(defaultOpen);
    const [code, setCode] = useState(orderCode);
    const [reason, setReason] = useState(category);
    const [description, setDescription] = useState('');
    const [requestStrike, setRequestStrike] = useState(false);
    const [error, setError] = useState('');
    const [pending, start] = useTransition();
    useEffect(() => { if (open) { setCode(orderCode); setReason(category); setDescription(''); setRequestStrike(false); setError(''); } }, [open, orderCode, category]);
    function submit() {
        setError('');
        start(async () => {
            const result = await submitClaimAction({orderCode: code, category: reason, description, requestStrike});
            if (!result.ok) { setError(result.error); return; }
            toast.success(t('claimSent'), {description: t('claimSentBody')});
            setOpen(false);
        });
    }
    return <>
        <Button type="button" variant={variant} size="sm" className="min-h-11 sm:min-h-9" onClick={() => setOpen(true)}>
            <MessageSquareWarning className="mr-1 size-4" aria-hidden="true"/>{label ?? t('claimOpen')}
        </Button>
        <Dialog open={open} onOpenChange={next => { if (!pending) setOpen(next); }}>
            {/* ECOMM-246: el modal no pasa del alto de la pantalla; título y botones fijos, y solo el cuerpo se desplaza. */}
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg" data-claim-dialog>
                <DialogHeader className="shrink-0 border-b py-4 pr-14 pl-5">
                    <DialogTitle className="text-lg font-semibold">{t('claimTitle')}</DialogTitle>
                    <DialogDescription>{t('claimIntro')}</DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4" data-claim-body>
                    <label className="block text-sm font-medium" htmlFor={`${id}-order`}>{t('claimOrder')}
                        <input id={`${id}-order`} className={`${field} h-10 font-mono uppercase`} value={code} maxLength={50} disabled={pending} placeholder={t('claimOrderPlaceholder')}
                               onChange={event => setCode(event.target.value)} aria-describedby={`${id}-order-help`}/>
                    </label>
                    <p id={`${id}-order-help`} className="-mt-2 text-xs text-muted-foreground">{t('claimOrderHelp')}</p>
                    <div>
                        <label className="block text-sm font-medium" htmlFor={`${id}-category`}>{t('claimCategory')}</label>
                        <Select items={[{value: '', label: t('claimCategoryPlaceholder')}, ...categories.map(item => ({value: item.code, label: item.label}))]} value={reason} disabled={pending} onValueChange={value => setReason(value || '')}>
                            <SelectTrigger id={`${id}-category`} className="mt-1 min-h-10 w-full"><SelectValue/></SelectTrigger>
                            <SelectContent>{categories.map(item => <SelectItem key={item.code} value={item.code}>{item.label}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    <label className="block text-sm font-medium" htmlFor={`${id}-text`}>{t('claimDescription')}</label>
                    <textarea id={`${id}-text`} rows={5} className={`${field} py-2`} value={description} maxLength={CLAIM_TEXT_LIMITS.max} disabled={pending}
                              placeholder={t('claimDescriptionPlaceholder')} onChange={event => setDescription(event.target.value)} aria-describedby={`${id}-count`}/>
                    <p id={`${id}-count`} className="text-xs text-muted-foreground">{t('claimCount', {count: description.trim().length, max: CLAIM_TEXT_LIMITS.max, min: CLAIM_TEXT_LIMITS.min})}</p>
                    <label className="flex items-start gap-2 text-sm">
                        <input type="checkbox" className="mt-0.5 size-4" checked={requestStrike} disabled={pending} onChange={event => setRequestStrike(event.target.checked)}/>
                        <span>{t('claimRequestStrike')}<span className="block text-xs text-muted-foreground">{t('claimRequestStrikeHelp')}</span></span>
                    </label>
                </div>
                <DialogFooter className="shrink-0 flex-row flex-wrap justify-end border-t px-5 py-4">
                    {/* En el pie, para que se vea aunque el cuerpo esté desplazado. */}
                    {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
                    <Button type="button" variant="outline" className="flex-1 sm:flex-none" disabled={pending} onClick={() => setOpen(false)}>{t('claimCancel')}</Button>
                    <Button type="button" className="flex-1 sm:flex-none" disabled={pending} onClick={submit}>{pending ? t('claimSending') : t('claimSubmit')}</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </>;
}
