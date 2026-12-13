'use client';

import { useState, useTransition } from 'react';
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
import {ECUADOR_MOBILE, formatEcuadorianMobile} from '@/lib/ecuador-mobile';
import {ecuadorIdErrorCode, formatEcuadorId} from '@/lib/ecuador-id';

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

type RegistrationFormData = z.infer<ReturnType<typeof createRegistrationSchema>>;

interface RegistrationFormProps {
    redirectTo?: string;
}

export function RegistrationForm({ redirectTo }: RegistrationFormProps) {
    const t = useTranslations('Auth');
    const errors = useTranslations('Errors');
    const common = useTranslations('Common');
    const [isPending, startTransition] = useTransition();
    const [serverError, setServerError] = useState<string | null>(null);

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

    const onSubmit = (data: RegistrationFormData) => {
        setServerError(null);

        startTransition(async () => {
            const formData = new FormData();
            formData.append('emailAddress', data.emailAddress);
            if (data.firstName) formData.append('firstName', data.firstName);
            if (data.lastName) formData.append('lastName', data.lastName);
            formData.append('phoneNumber', data.phoneNumber);
            if (data.identificacion) formData.append('identificacion', data.identificacion);
            formData.append('password', data.password);
            if (redirectTo) {
                formData.append('redirectTo', redirectTo);
            }

            const result = await registerAction(undefined, formData);
            if (result?.error) {
                setServerError(result.error);
            }
        });
    };

    const signInHref = redirectTo
        ? `/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`
        : '/sign-in';

    return (
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
                    <div className="space-y-5">
                        <FormField
                            control={form.control}
                            name="emailAddress"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('emailAddressLabel')}</FormLabel>
                                    <FormControl>
                                        <Input
                                            type="email"
                                            placeholder={t('emailPlaceholder')}
                                            disabled={isPending}
                                            {...field}
                                        />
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
                                            <Input
                                                type="text"
                                                placeholder={t('firstNamePlaceholder')}
                                                disabled={isPending}
                                                {...field}
                                            />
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
                                            <Input
                                                type="text"
                                                placeholder={t('lastNamePlaceholder')}
                                                disabled={isPending}
                                                {...field}
                                            />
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
                                        <Input
                                            type="tel"
                                            inputMode="numeric"
                                            autoComplete="tel-national"
                                            placeholder="096 264 6958"
                                            disabled={isPending}
                                            {...field}
                                            onChange={event => field.onChange(formatEcuadorianMobile(event.target.value))}
                                        />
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
                                        <Input
                                            inputMode="numeric"
                                            autoComplete="off"
                                            placeholder={common('ecuadorIdPlaceholder')}
                                            disabled={isPending}
                                            {...field}
                                            onChange={event => field.onChange(formatEcuadorId(event.target.value))}
                                        />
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
                                        <NewPasswordInput
                                            placeholder="••••••••"
                                            disabled={isPending}
                                            {...field}
                                        />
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
                                        <PasswordInput
                                            placeholder="••••••••"
                                            disabled={isPending}
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {serverError && (
                            <div role="alert" className="text-sm text-destructive">
                                {serverError}
                            </div>
                        )}

                        <Button type="submit" size="lg" className="min-h-11 w-full" disabled={isPending} aria-busy={isPending}>
                            {isPending ? t('creatingAccount') : t('createAccount')}
                        </Button>
                    </div>
                    <div className="mt-5">
                        <div className="text-sm text-center text-muted-foreground">
                            {t('alreadyHaveAccount')}{' '}
                            <Link href={signInHref} className="hover:text-primary underline">
                                {t('signInLink')}
                            </Link>
                        </div>
                    </div>
                </form>
            </Form>
    );
}
