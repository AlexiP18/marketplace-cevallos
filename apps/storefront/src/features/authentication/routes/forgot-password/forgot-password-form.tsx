'use client';

import { startTransition, useActionState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { requestPasswordResetAction } from './actions';
import { BoxField, BoxLabel, BoxLinks, BoxNote, BoxSubmit } from '@/features/authentication/box-label';
import { Envelope } from '@/components/ui/envelope';
import { Input } from '@/components/ui/input';
import { Form, FormField } from '@/components/ui/form';
import { useKeepTypedValues } from '@/lib/use-keep-typed-values';
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';

function createForgotPasswordSchema(t: ReturnType<typeof useTranslations<'Auth'>>) {
    return z.object({
        emailAddress: z.email(t('emailValidation')),
    });
}

type ForgotPasswordFormData = z.infer<ReturnType<typeof createForgotPasswordSchema>>;

interface ForgotPasswordFormProps {
    /** ECOMM-245: la carta ya se envió antes de que cargara la página. */
    sent?: boolean;
    /** ECOMM-245: el error de un envío anterior a la carga, hasta el siguiente envío. */
    initialError?: string;
}

export function ForgotPasswordForm({sent = false, initialError}: ForgotPasswordFormProps) {
    const t = useTranslations('Auth');
    const verify = useTranslations('Verify');
    const formRef = useRef<HTMLFormElement>(null);
    const [state, requestReset, isPending] = useActionState(requestPasswordResetAction, undefined);
    const error = state ? state.error : initialError;

    const forgotPasswordSchema = createForgotPasswordSchema(t);
    const form = useForm<ForgotPasswordFormData>({
        resolver: zodResolver(forgotPasswordSchema),
        defaultValues: {
            emailAddress: '',
        },
    });
    useKeepTypedValues(form, formRef);

    const onSubmit = (data: ForgotPasswordFormData) => {
        if (isPending) return;
        const formData = new FormData();
        formData.append('emailAddress', data.emailAddress);
        startTransition(() => requestReset(formData));
    };

    if (state ? state.success : sent) {
        return (
            <BoxLabel title={t('checkYourEmail')} data-reset-sent>
                <div className="box-letter">
                    <Envelope title={verify('letter.resetTitle')} message={verify('letter.resetBody')} from={verify('letter.from')} openLabel={verify('letter.open')} closeLabel={verify('letter.close')}/>
                </div>
                <BoxNote role="status">{t('checkYourEmailDescription')}</BoxNote>
                <BoxLinks><Link href="/sign-in">{t('backToSignIn')}</Link></BoxLinks>
            </BoxLabel>
        );
    }

    return (
        <BoxLabel title={t('forgotPasswordTitle')}>
            <Form {...form}>
                <form ref={formRef} action={requestReset} onSubmit={form.handleSubmit(onSubmit)} noValidate>
                    <BoxNote>{t('forgotPasswordDescription')}</BoxNote>
                    <FormField control={form.control} name="emailAddress" render={({ field }) => (
                        <BoxField label={t('email')}>
                            <Input type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={t('emailPlaceholder')} readOnly={isPending} {...field}/>
                        </BoxField>
                    )}/>
                    {error && !isPending && <BoxNote role="alert">{error}</BoxNote>}
                    <BoxSubmit pending={isPending} pendingLabel={t('sending')}>{t('sendResetLink')}</BoxSubmit>
                    <BoxLinks><Link href="/sign-in">{t('backToSignIn')}</Link></BoxLinks>
                </form>
            </Form>
        </BoxLabel>
    );
}
