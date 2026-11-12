'use client';

import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Landmark } from 'lucide-react';
import type { SellerFormData } from '../schema';

export function PaymentsStep({ form }: { form: UseFormReturn<SellerFormData> }) {
    const t = useTranslations('SellerRegistration');
    const hasSecondary = form.watch('hasSecondaryAccount');
    return (
            <div className="space-y-6 animate-in fade-in-50 duration-200">
                <div className="border-b pb-3">
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <Landmark className="h-5 w-5 text-primary" />
                        {t("step4Title")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        {t("step4Subtitle")}
                    </p>
                </div>

                {/* Modalidades de Pago */}
                <div className="space-y-3">
                    <FormLabel className="text-sm font-semibold">
                        {t("paymentModalitiesLabel")}
                    </FormLabel>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <FormField
                            control={form.control}
                            name="transferenciaBancaria"
                            render={({ field }) => (
                                <FormItem className="flex items-center space-x-3 space-y-0 rounded-md border p-3 bg-muted/20">
                                    <FormControl>
                                        <Checkbox
                                            checked={field.value}
                                            onCheckedChange={(c) => field.onChange(!!c)}
                                        />
                                    </FormControl>
                                    <FormLabel className="text-sm cursor-pointer font-normal">
                                        {t("paymentTransfer")}
                                    </FormLabel>
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="payphone"
                            render={({ field }) => (
                                <FormItem className="flex items-center space-x-3 space-y-0 rounded-md border p-3 bg-muted/20">
                                    <FormControl>
                                        <Checkbox
                                            checked={field.value}
                                            onCheckedChange={(c) => field.onChange(!!c)}
                                        />
                                    </FormControl>
                                    <FormLabel className="text-sm cursor-pointer font-normal">
                                        {t("paymentPayphone")}
                                    </FormLabel>
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="deuna"
                            render={({ field }) => (
                                <FormItem className="flex items-center space-x-3 space-y-0 rounded-md border p-3 bg-muted/20">
                                    <FormControl>
                                        <Checkbox
                                            checked={field.value}
                                            onCheckedChange={(c) => field.onChange(!!c)}
                                        />
                                    </FormControl>
                                    <FormLabel className="text-sm cursor-pointer font-normal">
                                        {t("paymentDeuna")}
                                    </FormLabel>
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="pagoEnLocal"
                            render={({ field }) => (
                                <FormItem className="flex items-center space-x-3 space-y-0 rounded-md border p-3 bg-muted/20">
                                    <FormControl>
                                        <Checkbox
                                            checked={field.value}
                                            onCheckedChange={(c) => field.onChange(!!c)}
                                        />
                                    </FormControl>
                                    <FormLabel className="text-sm cursor-pointer font-normal">
                                        {t("paymentInStore")}
                                    </FormLabel>
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="paypal"
                            render={({ field }) => (
                                <FormItem className="flex items-center space-x-3 space-y-0 rounded-md border p-3 bg-muted/20">
                                    <FormControl>
                                        <Checkbox
                                            checked={field.value}
                                            onCheckedChange={(c) => field.onChange(!!c)}
                                        />
                                    </FormControl>
                                    <FormLabel className="text-sm cursor-pointer font-normal">
                                        {t("paymentPaypal")}
                                    </FormLabel>
                                </FormItem>
                            )}
                        />
                    </div>
                    <FormMessage />
                </div>

                {/* Cuenta Bancaria Principal */}
                <div className="rounded-xl border p-4 bg-muted/10 space-y-4">
                    <div className="flex items-center gap-2 border-b pb-2">
                        <Landmark className="h-4 w-4 text-primary" />
                        <h4 className="font-semibold text-sm">{t("primaryAccountTitle")}</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="primaryBankName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("bankNameLabel")}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("bankNamePlaceholder")} {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="primaryAccountType"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("accountTypeLabel")}</FormLabel>
                                    <FormControl>
                                        <NativeSelect
                                            value={field.value}
                                            onChange={(e) => field.onChange(e.target.value)}
                                            className="w-full"
                                        >
                                            <NativeSelectOption value="AHORROS">{t("accountSavings")}</NativeSelectOption>
                                            <NativeSelectOption value="CORRIENTE">{t("accountChecking")}</NativeSelectOption>
                                        </NativeSelect>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="primaryAccountNumber"
                            render={({ field }) => (
                                <FormItem className="sm:col-span-2">
                                    <FormLabel>{t("accountNumberLabel")}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("accountNumberPlaceholder")} {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="primaryAccountHolderName"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("holderNameLabel")}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("holderNamePlaceholder")} {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="primaryAccountHolderId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t("holderIdLabel")}</FormLabel>
                                    <FormControl>
                                        <Input placeholder="1790012345001" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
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
                                    {t.rich("secondaryToggle", { strong: (chunks) => <strong>{chunks}</strong> })}
                                </FormLabel>
                            </FormItem>
                        )}
                    />

                    {hasSecondary && (
                        <div className="rounded-xl border p-4 bg-muted/10 space-y-4 animate-in fade-in-50 duration-200">
                            <div className="flex items-center gap-2 border-b pb-2">
                                <Landmark className="h-4 w-4 text-muted-foreground" />
                                <h4 className="font-semibold text-sm">{t("secondaryAccountTitle")}</h4>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <FormField
                                    control={form.control}
                                    name="secondaryBankName"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>{t("secondaryBankNameLabel")}</FormLabel>
                                            <FormControl>
                                                <Input placeholder={t("secondaryBankNamePlaceholder")} {...field} />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="secondaryAccountType"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>{t("secondaryAccountTypeLabel")}</FormLabel>
                                            <FormControl>
                                                <NativeSelect
                                                    value={field.value || 'CORRIENTE'}
                                                    onChange={(e) => field.onChange(e.target.value)}
                                                    className="w-full"
                                                >
                                                    <NativeSelectOption value="AHORROS">{t("accountSavings")}</NativeSelectOption>
                                                    <NativeSelectOption value="CORRIENTE">{t("accountChecking")}</NativeSelectOption>
                                                </NativeSelect>
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="secondaryAccountNumber"
                                    render={({ field }) => (
                                        <FormItem className="sm:col-span-2">
                                            <FormLabel>{t("secondaryAccountNumberLabel")}</FormLabel>
                                            <FormControl>
                                                <Input placeholder={t("secondaryAccountNumberPlaceholder")} {...field} />
                                            </FormControl>
                                        </FormItem>
                                    )}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>
    );
}
