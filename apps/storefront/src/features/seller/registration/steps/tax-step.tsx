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
import { FileText, AlertCircle, CheckCircle2 } from 'lucide-react';
import { validateEcuadorianRuc } from '../ruc';
import type { SellerFormData } from '../schema';
import { formatEcuadorianMobile } from '../ruc';

export function TaxStep({ form }: { form: UseFormReturn<SellerFormData> }) {
    const t = useTranslations('SellerRegistration');
    const regimenOptions = [
        { value: 'RIMPE_EMPRENDEDOR', label: t('regimenRimpeEntrepreneur') },
        { value: 'RIMPE_NEGOCIO_POPULAR', label: t('regimenRimpePopular') },
        { value: 'GENERAL', label: t('regimenGeneral') },
        { value: 'OTRO', label: t('regimenOther') },
    ];
    return (
            <div className="space-y-5 animate-in fade-in-50 duration-200 motion-reduce:animate-none">
                <div className="border-b pb-3">
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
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
                                        inputMode="numeric"
                                        maxLength={13}
                                        data-openreplay-obscured=""
                                        value={field.value}
                                        onChange={(e) => {
                                            const digits = e.target.value.replace(/\D/g, '').slice(0, 13);
                                            field.onChange(digits);
                                        }}
                                    />
                                </FormControl>
                                {field.value && field.value.length === 13 ? (
                                    rucValidation?.valid ? (
                                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mt-1">
                                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                            {t('rucValid', { type: t(`rucType_${rucValidation.type}`) })}
                                        </p>
                                    ) : (
                                        <p className="text-xs font-medium text-destructive flex items-center gap-1.5 mt-1">
                                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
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
                                <Select
                                    value={field.value}
                                    onValueChange={(v) => field.onChange(v ?? 'RIMPE_EMPRENDEDOR')}
                                    items={regimenOptions}
                                >
                                    <FormControl>
                                        <SelectTrigger className="min-h-11 w-full">
                                            <SelectValue />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {regimenOptions.map((item) => (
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
                        name="taxContactPhone"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("taxPhoneLabel")}</FormLabel>
                                <FormControl>
                                    <Input
                                        placeholder="096 264 6958"
                                        inputMode="tel"
                                        maxLength={12}
                                        data-openreplay-obscured=""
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
