'use client';

import { useActionState, useState } from 'react';
import { updateCustomerAction } from './actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {useTranslations} from 'next-intl';
import {formatEcuadorianMobile} from '@/lib/ecuador-mobile';
import {formatEcuadorId} from '@/lib/ecuador-id';
import type {CustomerContact} from '@/features/account/identity';

interface EditProfileFormProps {
    /** ECOMM-170: con una compra en proceso los datos personales no se editan. */
    locked?: boolean;
    customer: {
        firstName: string;
        lastName: string;
    } | null;
    /** Celular (obligatorio) y cédula o RUC (opcional) del cliente (ECOMM-82). */
    contact: CustomerContact | null;
}

export function EditProfileForm({ customer, contact, locked = false }: EditProfileFormProps) {
    const t = useTranslations('Account');
    const common = useTranslations('Common');
    const [state, formAction, isPending] = useActionState(updateCustomerAction, undefined);
    const [phoneNumber, setPhoneNumber] = useState(formatEcuadorianMobile(contact?.phoneNumber ?? ''));
    const [identificacion, setIdentificacion] = useState(contact?.identificacion ?? '');

    return (
        <Card>
            <CardHeader>
                <CardTitle>{t('personalInformation')}</CardTitle>
                <CardDescription>
                    {t('updatePersonalDetails')}
                </CardDescription>
            </CardHeader>
            <form id="edit-profile-form" action={formAction}>
                <CardContent className="space-y-4">
                    <fieldset disabled={locked} className="min-w-0 space-y-4 disabled:opacity-60" data-profile-locked={locked || undefined}>
                    <div className="space-y-2">
                        <Label htmlFor="firstName">{t('firstName')}</Label>
                        <Input
                            id="firstName"
                            name="firstName"
                            type="text"
                            placeholder={t('firstNamePlaceholder')}
                            defaultValue={customer?.firstName || ''}
                            required
                            disabled={isPending}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="lastName">{t('lastName')}</Label>
                        <Input
                            id="lastName"
                            name="lastName"
                            type="text"
                            placeholder={t('lastNamePlaceholder')}
                            defaultValue={customer?.lastName || ''}
                            required
                            disabled={isPending}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="phoneNumber">{t('phoneNumber')}</Label>
                        <Input
                            id="phoneNumber"
                            name="phoneNumber"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            placeholder="096 264 6958"
                            value={phoneNumber}
                            onChange={event => setPhoneNumber(formatEcuadorianMobile(event.target.value))}
                            aria-describedby="phoneNumber-hint"
                            required
                            disabled={isPending}
                        />
                        <p id="phoneNumber-hint" className="text-xs text-muted-foreground">{t('phoneNumberHint')}</p>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="identificacion">{t('identification')}</Label>
                        <Input
                            id="identificacion"
                            name="identificacion"
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder={common('ecuadorIdPlaceholder')}
                            value={identificacion}
                            onChange={event => setIdentificacion(formatEcuadorId(event.target.value))}
                            aria-describedby="identificacion-hint"
                            disabled={isPending}
                        />
                        <p id="identificacion-hint" className="text-xs text-muted-foreground">{t('identificationHint')}</p>
                    </div>
                    {state?.error && (
                        <div className="text-sm text-destructive" role="alert">
                            {state.error}
                        </div>
                    )}
                    {state?.success && (
                        <div className="text-sm text-green-700 dark:text-green-400" role="status">
                            {t('profileUpdated')}
                        </div>
                    )}
                    <Button type="submit" disabled={isPending}>
                        {isPending ? t('updating') : t('updateProfile')}
                    </Button>
                    </fieldset>
                </CardContent>
            </form>
        </Card>
    );
}
