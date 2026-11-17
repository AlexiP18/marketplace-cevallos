'use client';

import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { FileText, AlertCircle, CheckCircle2 } from 'lucide-react';
import { validateEcuadorianRuc } from '../ruc';
import type { SellerFormData } from '../schema';
import { formatEcuadorianMobile } from '../ruc';

export function TaxStep({ form }: { form: UseFormReturn<SellerFormData> }) {
    const t = useTranslations('SellerRegistration');
    return (
            <div className="space-y-5 animate-in fade-in-50 duration-200">
                <div className="border-b pb-3">
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" />
                        {t("step2Title")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        {t("step2Subtitle")}
                    </p>
                </div>

                <FormField
                    control={form.control}
                    name="ruc"
                    render={({ field }) => {
                        const rucValidation = field.value && field.value.length === 13 ? validateEcuadorianRuc(field.value) : null;
                        return (
                            <FormItem>
                                <FormLabel>{t("rucLabel")}</FormLabel>
                                <FormControl>
                                    <Input
                                        placeholder={t("rucPlaceholder")}
                                        maxLength={13}
                                        value={field.value}
                                        onChange={(e) => {
                                            const digits = e.target.value.replace(/\D/g, '').slice(0, 13);
                                            field.onChange(digits);
                                        }}
                                    />
                                </FormControl>
                                {field.value && field.value.length === 13 ? (
                                    rucValidation?.valid ? (
                                        <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-1">
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            {t('rucValid', { type: t(`rucType_${rucValidation.type}`) })}
                                        </p>
                                    ) : (
                                        <p className="text-xs font-medium text-destructive flex items-center gap-1.5 mt-1">
                                            <AlertCircle className="h-3.5 w-3.5" />
                                            {rucValidation && !rucValidation.valid ? t(`rucError_${rucValidation.error}`) : t('rucInvalidFallback')}
                                        </p>
                                    )
                                ) : field.value ? (
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {t('rucProgress', { count: field.value.length })}
                                    </p>
                                ) : (
                                    <FormDescription>
                                        {t("rucHelp")}
                                    </FormDescription>
                                )}
                                <FormMessage />
                            </FormItem>
                        );
                    }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="regimenSri"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("regimenLabel")}</FormLabel>
                                <FormControl>
                                    <NativeSelect
                                        value={field.value}
                                        onChange={(e) => field.onChange(e.target.value)}
                                        className="w-full"
                                    >
                                        <NativeSelectOption value="RIMPE_EMPRENDEDOR">
                                            {t("regimenRimpeEntrepreneur")}
                                        </NativeSelectOption>
                                        <NativeSelectOption value="RIMPE_NEGOCIO_POPULAR">
                                            {t("regimenRimpePopular")}
                                        </NativeSelectOption>
                                        <NativeSelectOption value="GENERAL">
                                            {t("regimenGeneral")}
                                        </NativeSelectOption>
                                        <NativeSelectOption value="OTRO">
                                            {t("regimenOther")}
                                        </NativeSelectOption>
                                    </NativeSelect>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="taxContactPhone"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("taxPhoneLabel")}</FormLabel>
                                <FormControl>
                                    <Input
                                        placeholder="096 264 6958"
                                        maxLength={12}
                                        value={field.value}
                                        onChange={(e) => field.onChange(formatEcuadorianMobile(e.target.value))}
                                    />
                                </FormControl>
                                <FormDescription className="text-[11px]">
                                    {t("phoneHint")}
                                </FormDescription>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <FormField
                    control={form.control}
                    name="calificacionArtesanalJnda"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("jndaLabel")}</FormLabel>
                            <FormControl>
                                <Input
                                    placeholder={t("jndaPlaceholder")}
                                    {...field}
                                />
                            </FormControl>
                            <FormDescription>
                                {t("jndaHelp")}
                            </FormDescription>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="obligadoContabilidad"
                    render={({ field }) => (
                        <FormItem className="flex items-start space-x-3 space-y-0 rounded-lg border p-4">
                            <FormControl>
                                <Checkbox
                                    checked={field.value}
                                    onCheckedChange={(checked) => field.onChange(!!checked)}
                                />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                                <FormLabel className="cursor-pointer">
                                    {t("accountingLabel")}
                                </FormLabel>
                                <p className="text-xs text-muted-foreground">
                                    {t("accountingHelp")}
                                </p>
                            </div>
                        </FormItem>
                    )}
                />
            </div>
    );
}
