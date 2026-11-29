'use client';

import type {ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import type {UseFormReturn} from 'react-hook-form';
import {Loader2, Lock, MapPinHouse, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {Field, FieldError, FieldGroup, FieldLabel} from '@/components/ui/field';
import type {EcuadorProvince} from '@/features/checkout/countries';
import {composeStreet, STREET_LIMITS} from '@/lib/street-address.mjs';

export interface AddressFormData {
    fullName: string;
    /** ECOMM-133: la dirección se escribe en tres campos y se guarda unida en `streetLine1`. */
    mainStreet: string;
    streetNumber?: string;
    crossStreet?: string;
    streetLine1?: string;
    streetLine2?: string;
    city: string;
    province: string;
    postalCode: string;
    countryCode: string;
    phoneNumber: string;
    company?: string;
}

/** Datos que se envían a Vendure: sin los tres campos de la calle, unidos en `streetLine1` (ECOMM-133). */
export function toAddressInput({mainStreet, streetNumber, crossStreet, ...rest}: AddressFormData) {
    return {...rest, streetLine1: composeStreet({mainStreet, streetNumber, crossStreet})};
}

/** La tienda vende solo en Ecuador (ECOMM-122): el país queda fijo. */
export const ECUADOR = 'EC';

/** Cantones de la provincia elegida (por nombre, que es lo que guarda la dirección de Vendure). */
export function citiesFor(provinces: EcuadorProvince[], province: string | undefined): string[] {
    return provinces.find(item => item.name === province)?.cities ?? [];
}

/**
 * Campos de la dirección de envío (ECOMM-122): provincia y, a su lado, la ciudad (cantón) de esa provincia, cargadas desde
 * Vendure; el país es Ecuador y no se cambia. Lo usan el modal «Agregar dirección» y el formulario de invitado.
 */
export function AddressFields({form, provinces, countryName, disabled, required = false}: {
    form: UseFormReturn<AddressFormData>;
    provinces: EcuadorProvince[];
    countryName: string;
    disabled?: boolean;
    /** Nombre y teléfono obligatorios (formulario de invitado). */
    required?: boolean;
}) {
    const t = useTranslations('Checkout');
    const {register, watch, setValue, formState: {errors}} = form;
    const province = watch('province');
    const city = watch('city');
    const cities = citiesFor(provinces, province);
    const provinceItems = provinces.map(item => ({value: item.name, label: item.name}));
    const cityItems = cities.map(item => ({value: item, label: item}));
    const provinceField = register('province', {
        required: t('provinceRequired'),
        onChange: () => setValue('city', '', {shouldValidate: false}),
    });
    const cityField = register('city', {required: t('cityRequired')});

    return <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
            <Field className="sm:col-span-2">
                <FieldLabel htmlFor="fullName">{required ? t('fullName') : t('fullNameLabel')}</FieldLabel>
                <Input id="fullName" autoComplete="name" disabled={disabled} {...register('fullName', required ? {required: t('fullNameRequired')} : {})}/>
                <FieldError>{errors.fullName?.message}</FieldError>
            </Field>

            <Field className="sm:col-span-2">
                <FieldLabel htmlFor="company">{t('company')}</FieldLabel>
                <Input id="company" autoComplete="organization" disabled={disabled} {...register('company')}/>
            </Field>

            <Field>
                <FieldLabel htmlFor="province">{t('provinceLabel')}</FieldLabel>
                <input type="hidden" {...provinceField}/>
                <Select
                    value={province || ''}
                    onValueChange={(next) => {
                        setValue('province', next ?? '', {shouldValidate: true, shouldDirty: true});
                        setValue('city', '', {shouldValidate: false});
                    }}
                    items={provinceItems}
                    disabled={disabled || !provinces.length}
                >
                    <SelectTrigger id="province" className="min-h-11 w-full" aria-invalid={!!errors.province}>
                        <SelectValue placeholder={t('selectProvince')}/>
                    </SelectTrigger>
                    <SelectContent>
                        {provinces.map(item => <SelectItem key={item.code} value={item.name}>{item.name}</SelectItem>)}
                    </SelectContent>
                </Select>
                <FieldError>{errors.province?.message}</FieldError>
            </Field>

            <Field>
                <FieldLabel htmlFor="city">{t('city')}</FieldLabel>
                <input type="hidden" {...cityField}/>
                <Select
                    value={city || ''}
                    onValueChange={(next) => setValue('city', next ?? '', {shouldValidate: true, shouldDirty: true})}
                    items={cityItems}
                    disabled={disabled || !cities.length}
                >
                    <SelectTrigger id="city" className="min-h-11 w-full" aria-invalid={!!errors.city}>
                        <SelectValue placeholder={cities.length ? t('selectCity') : t('selectProvinceFirst')}/>
                    </SelectTrigger>
                    <SelectContent>
                        {cities.map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                    </SelectContent>
                </Select>
                <FieldError>{errors.city?.message}</FieldError>
            </Field>

            {/* ECOMM-133: calle principal, número y calle secundaria, como se escriben las direcciones en Ecuador. */}
            <Field className="sm:col-span-2">
                <FieldLabel htmlFor="mainStreet">{t('mainStreet')}</FieldLabel>
                <Input id="mainStreet" autoComplete="address-line1" placeholder={t('mainStreetPlaceholder')} maxLength={STREET_LIMITS.mainStreet} disabled={disabled} data-openreplay-obscured=""
                       aria-invalid={!!errors.mainStreet} {...register('mainStreet', {validate: value => value.trim().length > 0 || t('streetRequired')})}/>
                <FieldError>{errors.mainStreet?.message}</FieldError>
            </Field>

            <Field>
                <FieldLabel htmlFor="streetNumber">{t('streetNumber')}</FieldLabel>
                <Input id="streetNumber" placeholder={t('streetNumberPlaceholder')} maxLength={STREET_LIMITS.streetNumber} disabled={disabled} data-openreplay-obscured="" {...register('streetNumber')}/>
            </Field>

            <Field>
                <FieldLabel htmlFor="crossStreet">{t('crossStreet')}</FieldLabel>
                <Input id="crossStreet" placeholder={t('crossStreetPlaceholder')} maxLength={STREET_LIMITS.crossStreet} disabled={disabled} data-openreplay-obscured="" {...register('crossStreet')}/>
            </Field>

            <Field className="sm:col-span-2">
                <FieldLabel htmlFor="streetLine2">{t('apartment')}</FieldLabel>
                <Input id="streetLine2" autoComplete="address-line2" disabled={disabled} data-openreplay-obscured="" {...register('streetLine2')}/>
            </Field>

            <Field>
                <FieldLabel htmlFor="postalCode">{t('postalCodeOptional')}</FieldLabel>
                <Input id="postalCode" autoComplete="postal-code" inputMode="numeric" disabled={disabled} {...register('postalCode')}/>
            </Field>

            <Field>
                <FieldLabel htmlFor="countryName">{t('country')}</FieldLabel>
                <div className="relative">
                    {/* ECOMM-143: bloqueado del todo: ni se enfoca ni se selecciona (el país lo fija la tienda). */}
                    <Input id="countryName" value={countryName} readOnly disabled tabIndex={-1} aria-readonly="true" aria-describedby="country-locked" className="pointer-events-none cursor-not-allowed select-none bg-muted pr-9 disabled:opacity-100"/>
                    <Lock className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true"/>
                </div>
                <input type="hidden" {...register('countryCode')}/>
                <p id="country-locked" className="text-xs text-muted-foreground">{t('countryLocked')}</p>
            </Field>

            <Field className="sm:col-span-2">
                <FieldLabel htmlFor="phoneNumber">{required ? t('phoneNumber') : t('phoneNumberLabel')}</FieldLabel>
                <Input id="phoneNumber" type="tel" autoComplete="tel" disabled={disabled} data-openreplay-obscured="" {...register('phoneNumber', required ? {required: t('phoneRequired')} : {})}/>
                <FieldError>{errors.phoneNumber?.message}</FieldError>
            </Field>
        </div>
    </FieldGroup>;
}

/**
 * Modal de dirección con cabecera fija (ícono, título y cerrar) y pie fijo (indicación, cancelar y guardar); el
 * formulario se desplaza entre ambos (ECOMM-122).
 */
export function AddressDialog({open, onOpenChange, title, description, saving, onSubmit, children}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    saving: boolean;
    onSubmit: () => void;
    children: ReactNode;
}) {
    const t = useTranslations('Checkout');
    return <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
            <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
                <header className="flex shrink-0 items-start gap-3 border-b bg-background px-5 py-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><MapPinHouse className="size-5" aria-hidden="true"/></span>
                    <div className="min-w-0 flex-1">
                        <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
                        <DialogDescription className="mt-0.5 text-sm text-muted-foreground">{description}</DialogDescription>
                    </div>
                    <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" className="shrink-0" disabled={saving}/>}>
                        <X aria-hidden="true"/><span className="sr-only">{t('cancel')}</span>
                    </DialogClose>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>

                <footer className="flex shrink-0 flex-col gap-3 border-t bg-muted/40 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">{t('addressFormHint')}</p>
                    <div className="flex shrink-0 gap-2">
                        <DialogClose render={<Button type="button" variant="outline" disabled={saving}/>}>{t('cancel')}</DialogClose>
                        <Button type="submit" disabled={saving}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true"/>}
                            {t('saveAddress')}
                        </Button>
                    </div>
                </footer>
            </form>
        </DialogContent>
    </Dialog>;
}
