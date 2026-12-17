'use client';

import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { NewPasswordInput } from '@/features/authentication/password-strength';
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { User } from 'lucide-react';
import type { SellerFormData } from '../schema';
import { formatEcuadorianMobile } from '../ruc';

export function AdminStep({ form }: { form: UseFormReturn<SellerFormData> }) {
    const t = useTranslations('SellerRegistration');
    return (
            <div className="space-y-5 animate-in fade-in-50 duration-200 motion-reduce:animate-none">
                <div className="border-b pb-3">
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <User className="h-5 w-5 text-primary" aria-hidden="true" />
                        {t("step3Title")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        {t.rich("step3Subtitle", { code: (chunks) => <code className="bg-muted px-1 rounded text-xs">{chunks}</code> })}
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("firstNameLabel")}</FormLabel>
                                <FormControl>
                                    <Input placeholder={t("firstNamePlaceholder")} {...field} />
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
                                <FormLabel>{t("lastNameLabel")}</FormLabel>
                                <FormControl>
                                    <Input placeholder={t("lastNamePlaceholder")} {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="emailAddress"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("emailLabel")}</FormLabel>
                                <FormControl>
                                    <Input type="email" placeholder={t("emailPlaceholder")} data-openreplay-obscured="" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="adminContactPhone"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("adminPhoneLabel")}</FormLabel>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("passwordLabel")}</FormLabel>
                                <FormControl>
                                    <NewPasswordInput placeholder={t("passwordPlaceholder")} data-openreplay-obscured="" {...field} />
                                </FormControl>
                                <FormDescription>{t("passwordHelp")}</FormDescription>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="confirmPassword"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>{t("confirmPasswordLabel")}</FormLabel>
                                <FormControl>
                                    <PasswordInput placeholder={t("confirmPasswordPlaceholder")} data-openreplay-obscured="" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>
            </div>
    );
}
