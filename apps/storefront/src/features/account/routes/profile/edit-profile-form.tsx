'use client';

import { useActionState, useEffect, useState } from 'react';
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
    customer: {
        firstName: string;
        lastName: string;
    } | null;
    /** Celular (obligatorio) y cédula o RUC (opcional) del cliente (ECOMM-82). */
    contact: CustomerContact | null;
}

export function EditProfileForm({ customer, contact }: EditProfileFormProps) {
    const t = useTranslations('Account');
    const common = useTranslations('Common');
    const [state, formAction, isPending] = useActionState(updateCustomerAction, undefined);
    const [phoneNumber, setPhoneNumber] = useState(formatEcuadorianMobile(contact?.phoneNumber ?? ''));
    const [identificacion, setIdentificacion] = useState(contact?.identificacion ?? '');

    useEffect(() => {
        if (state?.success) {
            const form = document.getElementById('edit-profile-form') as HTMLFormElement;
            form?.reset();
        }
    }, [state?.success]);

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
                    <div className="space-y-2">
                        <Label htmlFor="firstName">{t('firstName')}</Label>
                        <Input
                            id="firstName"
                            name="firstName"
                            type="text"
                            placeholder="John"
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
                            placeholder="Doe"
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
                        <div className="text-sm text-green-600">
                            {t('profileUpdated')}
                        </div>
                    )}
                    <Button type="submit" disabled={isPending}>
                        {isPending ? t('updating') : t('updateProfile')}
                    </Button>
                </CardContent>
            </form>
        </Card>
    );
}
