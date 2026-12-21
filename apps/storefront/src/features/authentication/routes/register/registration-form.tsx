'use client';

import { startTransition, useActionState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { registerAction } from './actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { NewPasswordInput } from '@/features/authentication/password-strength';
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';
import {ArrowRight, Check, IdCard, Loader2, LockKeyhole, Mail, Smartphone, UserRound, type LucideIcon} from 'lucide-react';
import {cloneElement, type ReactElement, type ReactNode} from 'react';
import {ECUADOR_MOBILE, formatEcuadorianMobile} from '@/lib/ecuador-mobile';
import {ecuadorIdErrorCode, formatEcuadorId} from '@/lib/ecuador-id';
import {useKeepTypedValues} from '@/lib/use-keep-typed-values';

function createRegistrationSchema(t: ReturnType<typeof useTranslations<'Auth'>>, errors: ReturnType<typeof useTranslations<'Errors'>>) {
    return z.object({
        emailAddress: z.string().email(t('emailValidation')),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        // ECOMM-82: el celular es obligatorio; la cédula o el RUC, opcional (solo se exige al comprar al por mayor).
        phoneNumber: z.string().min(1, errors('phoneRequired')).refine(value => ECUADOR_MOBILE.test(value), t('phoneNumberValidation')),
        identificacion: z.string().superRefine((value, issue) => {
            const code = ecuadorIdErrorCode(value);
            if (code) issue.addIssue({code: 'custom', message: errors(`ecuadorId.${code}`)});
        }),
        password: z.string().min(8, t('passwordMinLength')).max(72, t('passwordMaxLength')),
        confirmPassword: z.string(),
    }).refine((data) => data.password === data.confirmPassword, {
        message: t('passwordsMismatch'),
        path: ["confirmPassword"],
    });
}


const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * ECOMM-228: campo con ícono al inicio, como «Split Sign-up»; `end` muestra una marca al final (correo con formato
 * válido). `FormControl` le pasa el id y los atributos aria, y aquí siguen hasta el campo para no romper la etiqueta.
 */
function IconField({icon: Icon, end, children, ...control}: {icon: LucideIcon; end?: ReactNode; children: ReactElement<Record<string, unknown>>} & Record<string, unknown>) {
    return <div className="relative [&_input]:ps-9">
        <Icon className="pointer-events-none absolute start-3 top-2.5 z-10 size-4 text-muted-foreground pointer-coarse:top-3.5" aria-hidden="true"/>
        {cloneElement(children, control)}
        {end}
    </div>;
}

type RegistrationFormData = z.infer<ReturnType<typeof createRegistrationSchema>>;

interface RegistrationFormProps {
    redirectTo?: string;
    /** ECOMM-245: el error de un envío anterior a la carga, hasta el siguiente envío. */
    initialError?: string;
}

export function RegistrationForm({ redirectTo, initialError }: RegistrationFormProps) {
    const t = useTranslations('Auth');
    const errors = useTranslations('Errors');
    const common = useTranslations('Common');
    const formRef = useRef<HTMLFormElement>(null);
    // ECOMM-245: con `action`, el formulario también se envía si la página aún no termina de cargar, y siempre por POST.
    const [state, register, isPending] = useActionState(registerAction, undefined);
    const error = state ? state.error : initialError;

    const registrationSchema = createRegistrationSchema(t, errors);
    const form = useForm<RegistrationFormData>({
        resolver: zodResolver(registrationSchema),
        defaultValues: {
            emailAddress: '',
            firstName: '',
            lastName: '',
            phoneNumber: '',
            identificacion: '',
            password: '',
            confirmPassword: '',
        },
    });
    useKeepTypedValues(form, formRef, {phoneNumber: formatEcuadorianMobile, identificacion: formatEcuadorId});

    const onSubmit = (data: RegistrationFormData) => {
        // Cargar no es deshabilitar: el botón sigue a la vista, y un segundo envío se ignora.
        if (isPending) return;
        const formData = new FormData();
        formData.append('emailAddress', data.emailAddress);
        if (data.firstName) formData.append('firstName', data.firstName);
        if (data.lastName) formData.append('lastName', data.lastName);
        formData.append('phoneNumber', data.phoneNumber);
        if (data.identificacion) formData.append('identificacion', data.identificacion);
        formData.append('password', data.password);
        formData.append('confirmPassword', data.confirmPassword);
        if (redirectTo) {
            formData.append('redirectTo', redirectTo);
        }
        startTransition(() => register(formData));
    };

    const signInHref = redirectTo
        ? `/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`
        : '/sign-in';

    return (
            <Form {...form}>
                <form ref={formRef} action={register} onSubmit={form.handleSubmit(onSubmit)} noValidate>
                    {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo}/>}
                    <div className="space-y-5">
                        <FormField
                            control={form.control}
                            name="emailAddress"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('emailAddressLabel')}</FormLabel>
                                    <FormControl>
                                        <IconField icon={Mail} end={EMAIL_SHAPE.test(form.watch('emailAddress')) && <span className="pointer-events-none absolute end-3 top-2.5 pointer-coarse:top-3.5 grid size-4 place-items-center rounded-full bg-success text-white" title={t('emailLooksValid')}><Check className="size-2.5" strokeWidth={3.5} aria-hidden="true"/></span>}>
                                            <Input
                                                type="email"
                                                autoComplete="email"
                                                autoCapitalize="none"
                                                spellCheck={false}
                                                placeholder={t('emailPlaceholder')}
                                                readOnly={isPending}
                                                {...field}
                                            />
                                        </IconField>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-1 items-start gap-4 min-[380px]:grid-cols-2">
                            <FormField
                                control={form.control}
                                name="firstName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('firstNameLabel')}</FormLabel>
                                        <FormControl>
                                            <IconField icon={UserRound}>
                                                <Input
                                                    type="text"
                                                    autoComplete="given-name"
                                                    placeholder={t('firstNamePlaceholder')}
                                                    readOnly={isPending}
                                                    {...field}
                                                />
                                            </IconField>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="lastName"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>{t('lastNameLabel')}</FormLabel>
                                        <FormControl>
                                            <IconField icon={UserRound}>
                                                <Input
                                                    type="text"
                                                    autoComplete="family-name"
                                                    placeholder={t('lastNamePlaceholder')}
                                                    readOnly={isPending}
                                                    {...field}
                                                />
                                            </IconField>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField
                            control={form.control}
                            name="phoneNumber"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('phoneNumberLabel')}</FormLabel>
                                    <FormControl>
                                        <IconField icon={Smartphone}>
                                            <Input
                                                type="tel"
                                                inputMode="numeric"
                                                autoComplete="tel-national"
                                                placeholder="096 264 6958"
                                                readOnly={isPending}
                                                {...field}
                                                onChange={event => field.onChange(formatEcuadorianMobile(event.target.value))}
                                            />
                                        </IconField>
                                    </FormControl>
                                    <FormDescription>{t('phoneNumberHint')}</FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="identificacion"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('identificationLabel')}</FormLabel>
                                    <FormControl>
                                        <IconField icon={IdCard}>
                                            <Input
                                                inputMode="numeric"
                                                autoComplete="off"
                                                placeholder={common('ecuadorIdPlaceholder')}
                                                readOnly={isPending}
                                                {...field}
                                                onChange={event => field.onChange(formatEcuadorId(event.target.value))}
                                            />
                                        </IconField>
                                    </FormControl>
                                    <FormDescription>{t('identificationHint')}</FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="password"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('passwordLabel')}</FormLabel>
                                    <FormControl>
                                        <IconField icon={LockKeyhole}>
                                            <NewPasswordInput
                                                placeholder="••••••••"
                                                readOnly={isPending}
                                                {...field}
                                            />
                                        </IconField>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="confirmPassword"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('confirmPasswordLabel')}</FormLabel>
                                    <FormControl>
                                        <IconField icon={LockKeyhole}>
                                            <PasswordInput
                                                autoComplete="new-password"
                                                placeholder="••••••••"
                                                readOnly={isPending}
                                                {...field}
                                            />
                                        </IconField>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {error && !isPending && (
                            <div role="alert" className="text-sm text-destructive">
                                {error}
                            </div>
                        )}

                        {/* ECOMM-228: aviso del tratamiento de datos, como el pie de «Split Sign-up». */}
                        <p className="text-pretty text-xs text-muted-foreground">
                            {t.rich('dataNotice', {link: chunks => <Link href="/tratamiento-de-datos" className="font-medium text-foreground underline underline-offset-4">{chunks}</Link>})}
                        </p>

                        <Button type="submit" size="lg" className="min-h-11 w-full transition-[scale,background-color] duration-150 active:scale-[0.98]" aria-busy={isPending || undefined}>
                            {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true"/> : null}
                            {isPending ? t('creatingAccount') : t('createAccount')}
                            {isPending ? null : <ArrowRight className="size-4" aria-hidden="true"/>}
                        </Button>
                    </div>
                    <div className="mt-5">
                        <div className="text-sm text-center text-muted-foreground">
                            {t('alreadyHaveAccount')}{' '}
                            <Link href={signInHref} className="inline-flex min-h-11 items-center px-1 font-medium text-foreground underline underline-offset-4 hover:text-primary">
                                {t('signInLink')}
                            </Link>
                        </div>
                    </div>
                </form>
            </Form>
    );
}
