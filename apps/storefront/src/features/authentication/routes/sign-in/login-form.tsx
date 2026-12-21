'use client';

import {startTransition, useActionState, useMemo, useRef} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import * as z from 'zod';
import {loginAction} from './actions';
import {BoxDone, BoxField, BoxLinks, BoxNote, BoxSubmit} from '@/features/authentication/box-label';
import {Input} from '@/components/ui/input';
import {PasswordInput} from '@/components/ui/password-input';
import {Form, FormField} from '@/components/ui/form';
import {useKeepTypedValues} from '@/lib/use-keep-typed-values';
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';

interface LoginFormData {
    username: string;
    password: string;
}

interface LoginFormProps {
    redirectTo?: string;
    /** ECOMM-170: viene de restablecer la contraseña; se confirma el cambio y se pide entrar con la nueva. */
    passwordReset?: boolean;
    /** ECOMM-245: el error de un envío anterior a la carga, hasta el siguiente envío. */
    initialError?: string;
}

export function LoginForm({redirectTo, passwordReset = false, initialError}: LoginFormProps) {
    const t = useTranslations('Auth');
    const formRef = useRef<HTMLFormElement>(null);
    // ECOMM-245: con `action`, el formulario también se envía si la página aún no termina de cargar, y siempre por POST.
    const [state, login, isPending] = useActionState(loginAction, undefined);
    const error = state ? state.error : initialError;
    const loginSchema = useMemo(() => z.object({
        username: z.email(t('emailValidation')),
        password: z.string().min(1, t('passwordRequired')),
    }), [t]);

    const form = useForm<LoginFormData>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            username: '',
            password: '',
        },
    });
    useKeepTypedValues(form, formRef);

    const onSubmit = (data: LoginFormData) => {
        if (isPending) return;
        const formData = new FormData();
        formData.append('username', data.username);
        formData.append('password', data.password);
        if (redirectTo) {
            formData.append('redirectTo', redirectTo);
        }
        startTransition(() => login(formData));
    };

    const registerHref = redirectTo
        ? `/register?redirectTo=${encodeURIComponent(redirectTo)}`
        : '/register';

    return (
        <Form {...form}>
            <form ref={formRef} action={login} onSubmit={form.handleSubmit(onSubmit)} noValidate>
                {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo}/>}
                {passwordReset && <BoxDone data-password-reset>{t('passwordResetDone')}</BoxDone>}
                <FormField control={form.control} name="username" render={({field}) => (
                    <BoxField label={t('email')}>
                        <Input type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={t('emailPlaceholder')} readOnly={isPending} {...field}/>
                    </BoxField>
                )}/>
                <FormField control={form.control} name="password" render={({field}) => (
                    <BoxField label={t('password')}>
                        <PasswordInput autoComplete="current-password" readOnly={isPending} {...field}/>
                    </BoxField>
                )}/>
                {error && !isPending && <BoxNote role="alert">{error}</BoxNote>}
                <BoxSubmit pending={isPending} pendingLabel={t('signingIn')}>{t('signIn')}</BoxSubmit>
                <BoxLinks>
                    <Link href="/forgot-password">{t('forgotPassword')}</Link>
                    <Link href={registerHref}>{t('createAccount')}</Link>
                </BoxLinks>
            </form>
        </Form>
    );
}
