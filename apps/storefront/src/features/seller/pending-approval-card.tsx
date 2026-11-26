'use client';

import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useTranslations } from 'next-intl';
import { Link } from '@/platform/i18n/navigation';
import { RegisteredSellerProfile, SellerConsentReceipt } from './types';
import { Clock, CheckCircle2, Store, ArrowRight, ShieldAlert, ShieldCheck, Building2, User, Phone, MapPin, CreditCard } from 'lucide-react';
import { DECLARABLE_WALLETS } from './registration/schema';

interface PendingApprovalCardProps {
    profile: RegisteredSellerProfile;
    adminEmail?: string;
    ruc?: string;
    regimenSri?: string;
    /** ECOMM-134: comprobantes de las aceptaciones registradas. */
    consents?: SellerConsentReceipt[];
    onReset?: () => void;
}

export function PendingApprovalCard({ profile, adminEmail, ruc, regimenSri, consents = [] }: PendingApprovalCardProps) {
    const t = useTranslations('SellerRegistration');
    const paymentMethods = [];
    if (profile.paymentModalities?.paypal) paymentMethods.push('PayPal');
    if (profile.paymentModalities?.transferenciaBancaria) paymentMethods.push(t('doneMethodTransfer'));
    if (profile.paymentModalities?.pagoEnLocal) paymentMethods.push(t('doneMethodInStore'));
    for (const wallet of DECLARABLE_WALLETS) {
        if (profile.paymentModalities?.billeterasDigitales?.includes(wallet.code)) paymentMethods.push(wallet.name);
    }

    return (
        <Card className="w-full max-w-3xl mx-auto shadow-lg border-amber-200/80 dark:border-amber-900/50 bg-card overflow-hidden">
            {/* Header banner */}
            <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/5 dark:from-amber-950/40 dark:to-background p-6 border-b border-amber-200/50 dark:border-amber-900/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-full">
                            <Clock className="h-8 w-8 animate-pulse" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                    {t('doneRegistered')}
                                </span>
                                <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10">
                                    <Clock className="h-3 w-3 mr-1 inline" />
                                    {t('donePending')}
                                </Badge>
                            </div>
                            <h2 className="text-2xl font-bold tracking-tight text-foreground mt-0.5">
                                {t('doneHeadline')}
                            </h2>
                        </div>
                    </div>
                </div>
            </div>

            <CardContent className="p-6 sm:p-8 space-y-6">
                {/* Notice Alert */}
                <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800/60 p-4 sm:p-5 flex items-start gap-4 text-amber-900 dark:text-amber-200">
                    <ShieldAlert className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-sm leading-relaxed">
                        <p className="font-semibold text-base">
                            {t('doneCreated')}
                        </p>
                        <p className="text-muted-foreground text-amber-800/90 dark:text-amber-300/80">
                            {t.rich('doneNotice', { strong: (chunks) => <strong>{chunks}</strong> })}
                        </p>
                    </div>
                </div>

                {/* Summary Grid */}
                <div className="space-y-3">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Store className="h-4 w-4" />
                        {t('doneSummary')}
                    </h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border bg-muted/30 p-5">
                        <div className="space-y-3">
                            <div>
                                <p className="text-xs text-muted-foreground">{t('doneBusinessName')}</p>
                                <p className="font-semibold text-foreground flex items-center gap-1.5">
                                    <Building2 className="h-4 w-4 text-primary shrink-0" />
                                    {profile.businessName}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-muted-foreground">{t('doneSlug')}</p>
                                <code className="text-xs font-mono bg-background px-2 py-0.5 rounded border border-border">
                                    /{profile.slug}
                                </code>
                            </div>

                            <div>
                                <p className="text-xs text-muted-foreground">{t('doneAddress')}</p>
                                <p className="text-sm text-foreground flex items-center gap-1.5">
                                    <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                                    {profile.address}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-muted-foreground">{t('doneBusinessPhone')}</p>
                                <p className="text-sm text-foreground flex items-center gap-1.5">
                                    <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                                    {profile.contactPhone}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-3">
                            {adminEmail && (
                                <div>
                                    <p className="text-xs text-muted-foreground">{t('doneAdminEmail')}</p>
                                    <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
                                        <User className="h-4 w-4 text-primary shrink-0" />
                                        {adminEmail}
                                    </p>
                                </div>
                            )}

                            {ruc && (
                                <div>
                                    <p className="text-xs text-muted-foreground">{t('doneRuc')}</p>
                                    <p className="text-sm font-mono text-foreground">{ruc}</p>
                                </div>
                            )}

                            {regimenSri && (
                                <div>
                                    <p className="text-xs text-muted-foreground">{t('doneRegimen')}</p>
                                    <p className="text-sm font-medium text-foreground">{regimenSri}</p>
                                </div>
                            )}

                            {paymentMethods.length > 0 && (
                                <div>
                                    <p className="text-xs text-muted-foreground mb-1">{t('donePayments')}</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {paymentMethods.map((m) => (
                                            <span
                                                key={m}
                                                className="inline-flex items-center text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full"
                                            >
                                                <CreditCard className="h-3 w-3 mr-1 inline" />
                                                {m}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* ECOMM-134: huella de cada aceptación, por si el solicitante necesita demostrarla. */}
                {consents.length > 0 && (
                    <div className="rounded-xl border bg-card p-5 space-y-3" data-consent-receipts>
                        <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            {t('consentReceiptsTitle')}
                        </h4>
                        <p className="text-xs text-muted-foreground">{t('consentReceiptsHelp')}</p>
                        <ul className="space-y-2 text-sm">
                            {consents.map((consent) => (
                                <li key={consent.documentCode} className="rounded-md bg-muted/40 p-2">
                                    <p className="font-medium">{consent.documentTitle}</p>
                                    <p className="text-xs text-muted-foreground">{new Date(consent.acceptedAt).toLocaleString()}</p>
                                    <p className="break-all font-mono text-[11px]">{consent.evidenceHash}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Next Steps */}
                <div className="rounded-xl border bg-card p-5 space-y-3">
                    <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        {t('doneNextTitle')}
                    </h4>
                    <ul className="text-sm text-muted-foreground space-y-2 list-disc list-inside">
                        <li>{t('doneNext1')}</li>
                        <li>{t.rich('doneNext2', { strong: (chunks) => <strong>{chunks}</strong> })}</li>
                        <li>{t.rich('doneNext3', { code: (chunks) => <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{chunks}</code> })}</li>
                    </ul>
                </div>
            </CardContent>

            <CardFooter className="bg-muted/20 px-6 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-t">
                <p className="text-xs text-muted-foreground text-center sm:text-left">
                    {t('doneSupport')}
                </p>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <Button render={<Link href="/" />} variant="outline" className="w-full sm:w-auto">
                        {t('doneHome')}
                    </Button>
                    <Button render={<Link href="/collection/calzado" />} className="w-full sm:w-auto">
                        {t('doneCatalog')}
                        <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}
