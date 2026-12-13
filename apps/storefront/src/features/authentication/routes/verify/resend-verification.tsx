'use client';

import {useId, useState, useTransition, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {Loader2, MailCheck} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Envelope} from '@/components/ui/envelope';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {resendVerificationAction} from './resend-actions';

/** ECOMM-189: el enlace de verificación vence a los 15 minutos; con este formulario el comprador pide otro. */
export function ResendVerification() {
    const t = useTranslations('Verify');
    const id = useId();
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [sent, setSent] = useState(false);
    const [pending, start] = useTransition();
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        start(async () => {
            const result = await resendVerificationAction(email);
            if (result.error) setError(result.error);
            else setSent(true);
        });
    };
    if (sent) return <div className="space-y-3">
        <Envelope title={t('letter.verifyTitle')} message={t('letter.verifyBody')} from={t('letter.from')} openLabel={t('letter.open')} closeLabel={t('letter.close')}/>
        <p role="status" className="flex items-start gap-2 rounded-md border border-emerald-600/40 bg-emerald-50 p-3 text-sm dark:bg-emerald-950/30" data-verification-resent>
        <MailCheck className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true"/>{t('resend.sent')}
        </p>
    </div>;
    return <form onSubmit={submit} className="space-y-3 rounded-md border p-4" data-verification-resend noValidate>
        <div className="space-y-1">
            <p className="font-semibold">{t('resend.title')}</p>
            <p className="text-sm text-muted-foreground">{t('resend.help')}</p>
        </div>
        <div className="space-y-1">
            <Label htmlFor={`${id}-email`}>{t('resend.email')}</Label>
            <Input id={`${id}-email`} type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)}
                aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}/>
        </div>
        {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" aria-busy={pending} onClick={event => { if (pending) event.preventDefault(); }}>
            {pending && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true"/>}
            {t('resend.submit')}
        </Button>
    </form>;
}
