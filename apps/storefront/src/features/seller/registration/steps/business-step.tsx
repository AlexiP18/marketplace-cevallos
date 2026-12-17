'use client';

import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Building2 } from 'lucide-react';
import type { SellerFormData } from '../schema';
import { formatEcuadorianMobile } from '../ruc';
import { sanitizeSlugInput } from '../slug';

export function BusinessStep({ form, onBusinessNameChange }: { form: UseFormReturn<SellerFormData>; onBusinessNameChange: (value: string) => void }) {
    const t = useTranslations('SellerRegistration');
    return (
            <div className="space-y-5 animate-in fade-in-50 duration-200 motion-reduce:animate-none">
                <div className="border-b pb-3">
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
                        {t("step1Title")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        {t("step1Subtitle")}
                    </p>
                </div>

                <FormField
                    control={form.control}
                    name="businessName"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("businessNameLabel")}</FormLabel>
                            <FormControl>
                                <Input
                                    placeholder={t("businessNamePlaceholder")}
                                    value={field.value}
                                    onChange={(e) => onBusinessNameChange(e.target.value)}
                                />
                            </FormControl>
                            <FormDescription>
                                {t("businessNameHelp")}
                            </FormDescription>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="slug"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t("slugLabel")}</FormLabel>
                            <FormControl>
                                <div className="flex items-center rounded-md border bg-muted/40 px-3">
                                    <span className="text-xs font-mono text-muted-foreground">tienda/</span>
                                    {/* ECOMM-134: solo minúsculas, números y guiones; lo demás no se puede escribir. */}
                                    <Input
                                        {...field}
                                        onChange={(e) => field.onChange(sanitizeSlugInput(e.target.value))}
                                        placeholder="calzados-los-andes"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        maxLength={60}
                                        className="border-0 bg-transparent shadow-none px-1 font-mono text-xs focus-visible:ring-0"
                                    />
                                </div>
                            </FormControl>
                            <FormDescription>
                                {t("slugHelp")}
                            </FormDescription>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* ECOMM-134: dirección del local en calle principal, número y calle secundaria. */}
                    <fieldset className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <legend className="mb-2 text-sm font-medium">{t("addressLabel")}</legend>
                        <FormField
                            control={form.control}
                            name="addressMain"
                            render={({ field }) => (
                                <FormItem className="sm:col-span-2">
                                    <FormLabel className="text-xs">{t("addressMainLabel")}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("addressMainPlaceholder")} maxLength={100} autoComplete="address-line1" data-openreplay-obscured="" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="addressNumber"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-xs">{t("addressNumberLabel")}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("addressNumberPlaceholder")} maxLength={20} data-openreplay-obscured="" {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="addressCross"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-xs">{t("addressCrossLabel")}</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("addressCrossPlaceholder")} maxLength={100} data-openreplay-obscured="" {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        {/* ECOMM-195: enlace de Google Maps del local, opcional; la página del taller lo muestra. */}
                        <FormField
                            control={form.control}
                            name="addressMaps"
                            render={({ field }) => (
                                <FormItem className="sm:col-span-4">
                                    <FormLabel className="text-xs">{t("addressMapsLabel")}</FormLabel>
                                    <FormControl>
                                        <Input type="url" inputMode="url" autoComplete="url" placeholder={t("addressMapsPlaceholder")} maxLength={500} {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormDescription className="text-xs">{t("addressMapsHelp")}</FormDescription>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </fieldset>

                    <FormField
                        control={form.control}
                        name="businessContactPhone"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("businessPhoneLabel")}</FormLabel>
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

                    <FormField
                        control={form.control}
                        name="socialWhatsapp"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("whatsappLabel")}</FormLabel>
                                <FormControl>
                                    <Input
                                        placeholder="096 264 6958"
                                        inputMode="tel"
                                        maxLength={12}
                                        value={field.value || ''}
                                        onChange={(e) => field.onChange(formatEcuadorianMobile(e.target.value))}
                                    />
                                </FormControl>
                                <FormDescription className="text-[11px]">
                                    {t("whatsappHint")}
                                </FormDescription>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <div className="border-t pt-4 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {t("socialTitle")}
                    </p>
                    <p className="text-xs text-muted-foreground">{t("socialHint")}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <FormField
                            control={form.control}
                            name="socialInstagram"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-xs">Instagram</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("socialInstagramPlaceholder")} autoCapitalize="none" spellCheck={false} {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="socialFacebook"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-xs">Facebook</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("socialFacebookPlaceholder")} autoCapitalize="none" spellCheck={false} {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="socialTiktok"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-xs">TikTok</FormLabel>
                                    <FormControl>
                                        <Input placeholder={t("socialTiktokPlaceholder")} autoCapitalize="none" spellCheck={false} {...field} value={field.value ?? ""} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </div>
            </div>
    );
}
