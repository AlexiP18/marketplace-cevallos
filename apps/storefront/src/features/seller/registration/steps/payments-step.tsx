'use client';

import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Landmark, Wallet } from 'lucide-react';
import { formatEcuadorId } from '@/lib/ecuador-id';
import { DECLARABLE_WALLETS, type SellerFormData } from '../schema';
import { InstitutionCombobox } from '../institution-combobox';

type AccountPrefix = 'primary' | 'secondary';
type Modality = 'transferenciaBancaria' | 'pagoEnLocal' | 'paypal';

const MODALITIES: Array<[Modality, string]> = [
    ['transferenciaBancaria', 'paymentTransfer'],
    ['pagoEnLocal', 'paymentInStore'],
    ['paypal', 'paymentPaypal'],
];

/** Campos de una cuenta bancaria: institución de la lista, tipo, número y titular (ECOMM-95). */
function AccountFields({ form, prefix, institutions }: { form: UseFormReturn<SellerFormData>; prefix: AccountPrefix; institutions: string[] }) {
    const t = useTranslations('SellerRegistration');
    const accountTypeOptions = [
        { value: 'AHORROS', label: t('accountSavings') },
        { value: 'CORRIENTE', label: t('accountChecking') },
    ];
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name={`${prefix}BankName`}
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t('bankNameLabel')}</FormLabel>
                        <FormControl>
                            <InstitutionCombobox institutions={institutions} value={field.value ?? ''} onChange={field.onChange} onBlur={field.onBlur} />
                        </FormControl>
                        <FormDescription className="text-[11px]">{t('bankNameHint')}</FormDescription>
                        <FormMessage />
                    </FormItem>
                )}
            />

            <FormField
                control={form.control}
                name={`${prefix}AccountType`}
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t('accountTypeLabel')}</FormLabel>
                        <Select
                            value={field.value || 'AHORROS'}
                            onValueChange={(v) => field.onChange(v ?? 'AHORROS')}
                            items={accountTypeOptions}
                        >
                            <FormControl>
                                <SelectTrigger className="min-h-11 w-full">
                                    <SelectValue />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {accountTypeOptions.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )}
            />

            <FormField
                control={form.control}
                name={`${prefix}AccountNumber`}
                render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                        <FormLabel>{t('accountNumberLabel')}</FormLabel>
                        <FormControl>
                            <Input placeholder={t('accountNumberPlaceholder')} inputMode="numeric" data-openreplay-obscured="" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />

            <FormField
                control={form.control}
                name={`${prefix}AccountHolderName`}
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t('holderNameLabel')} *</FormLabel>
                        <FormControl>
                            <Input placeholder={t('holderNamePlaceholder')} autoComplete="name" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />

            <FormField
                control={form.control}
                name={`${prefix}AccountHolderId`}
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>{t('holderIdLabel')} *</FormLabel>
                        <FormControl>
                            <Input
                                placeholder="1790012345001"
                                inputMode="numeric"
                                maxLength={13}
                                data-openreplay-obscured=""
                                name={field.name}
                                ref={field.ref}
                                onBlur={field.onBlur}
                                value={field.value ?? ''}
                                onChange={(e) => field.onChange(formatEcuadorId(e.target.value))}
                            />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                )}
            />
        </div>
    );
}

export function PaymentsStep({ form, institutions }: { form: UseFormReturn<SellerFormData>; institutions: string[] }) {
    const t = useTranslations('SellerRegistration');
    const hasSecondary = form.watch('hasSecondaryAccount');
    const wallets = form.watch('billeterasDigitales');
    const toggleWallet = (code: SellerFormData['billeterasDigitales'][number], checked: boolean) => {
        const next = DECLARABLE_WALLETS.map(wallet => wallet.code).filter(item => item === code ? checked : wallets.includes(item));
        form.setValue('billeterasDigitales', next, { shouldDirty: true });
        void form.trigger('transferenciaBancaria');
    };
    return (
            <div className="space-y-6 animate-in fade-in-50 duration-200 motion-reduce:animate-none">
                <div className="border-b pb-3">
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <Landmark className="h-5 w-5 text-primary" aria-hidden="true" />
                        {t('step4Title')}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        {t('step4Subtitle')}
                    </p>
                </div>

                {/* Modalidades de pago: el mensaje de «al menos una» se muestra en transferenciaBancaria */}
                <FormField
                    control={form.control}
                    name="transferenciaBancaria"
                    render={() => (
                        <FormItem className="space-y-3">
                            <FormLabel className="text-sm font-semibold">{t('paymentModalitiesLabel')}</FormLabel>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {MODALITIES.map(([name, label]) => (
                                    <FormField
                                        key={name}
                                        control={form.control}
                                        name={name}
                                        render={({ field }) => (
                                            <FormItem className="flex items-center space-x-3 space-y-0 rounded-md border p-3 bg-muted/20">
                                                <FormControl>
                                                    <Checkbox
                                                        checked={field.value}
                                                        onCheckedChange={(c) => { field.onChange(!!c); void form.trigger('transferenciaBancaria'); }}
                                                    />
                                                </FormControl>
                                                <FormLabel className="text-sm cursor-pointer font-normal">{t(label)}</FormLabel>
                                            </FormItem>
                                        )}
                                    />
                                ))}
                            </div>

                            <fieldset className="rounded-md border p-3 bg-muted/20">
                                <legend className="flex items-center gap-2 px-1 text-sm font-medium">
                                    <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                                    {t('paymentWallets')}
                                </legend>
                                <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
                                    {DECLARABLE_WALLETS.map(wallet => (
                                        <label key={wallet.code} className="flex min-h-11 items-center gap-3 text-sm cursor-pointer">
                                            <Checkbox
                                                checked={wallets.includes(wallet.code)}
                                                onCheckedChange={(c) => toggleWallet(wallet.code, !!c)}
                                            />
                                            {wallet.name}
                                        </label>
                                    ))}
                                </div>
                                <p className="mt-2 text-xs text-muted-foreground">{t('walletsAfterApproval')}</p>
                            </fieldset>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                {/* Cuenta Bancaria Principal */}
                <div className="rounded-xl border p-4 bg-muted/10 space-y-4">
                    <div className="flex items-center gap-2 border-b pb-2">
                        <Landmark className="h-4 w-4 text-primary" />
                        <h4 className="font-semibold text-sm">{t('primaryAccountTitle')}</h4>
                    </div>
                    <AccountFields form={form} prefix="primary" institutions={institutions} />
                </div>

                {/* Cuenta Secundaria Opcional */}
                <div className="space-y-4">
                    <FormField
                        control={form.control}
                        name="hasSecondaryAccount"
                        render={({ field }) => (
                            <FormItem className="flex items-center space-x-3 space-y-0 rounded-lg border p-4 bg-muted/20">
                                <FormControl>
                                    <Checkbox
                                        checked={field.value}
                                        onCheckedChange={(c) => field.onChange(!!c)}
                                    />
                                </FormControl>
                                <FormLabel className="cursor-pointer text-sm font-normal">
                                    {t.rich('secondaryToggle', { strong: (chunks) => <strong>{chunks}</strong> })}
                                </FormLabel>
                            </FormItem>
                        )}
                    />

                    {hasSecondary && (
                        <div className="rounded-xl border p-4 bg-muted/10 space-y-4 animate-in fade-in-50 duration-200">
                            <div className="flex items-center gap-2 border-b pb-2">
                                <Landmark className="h-4 w-4 text-muted-foreground" />
                                <h4 className="font-semibold text-sm">{t('secondaryAccountTitle')}</h4>
                            </div>
                            <AccountFields form={form} prefix="secondary" institutions={institutions} />
                        </div>
                    )}
                </div>
            </div>
    );
}
