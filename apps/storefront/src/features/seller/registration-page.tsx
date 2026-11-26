import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getRouteLocale } from '@/platform/i18n/server';
import { Suspense } from 'react';
import { SellerRegistrationForm } from '@/features/seller/seller-registration-form';
import { getFinancialInstitutionNames } from '@/features/seller/registration/institutions';
import { getSellerLegalDocuments } from '@/features/legal/data';
import { CevallosNotice } from '@/features/seller/registration/cevallos-notice';
import { Store, ShieldCheck, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({ locale, namespace: 'SellerRegistration' });
    return {
        title: t('metaTitle'),
        description: t('metaDescription'),
    };
}

function FormSkeleton() {
    return (
        <Card className="max-w-3xl mx-auto">
            <CardContent className="space-y-6 pt-6">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-4 w-full" />
                <div className="grid grid-cols-2 gap-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                </div>
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-10 w-32 ml-auto" />
            </CardContent>
        </Card>
    );
}

/** Las instituciones financieras (ECOMM-95) y los documentos legales (ECOMM-134) se cargan en el servidor. */
async function RegistrationForm() {
    const [institutions, legalDocuments] = await Promise.all([getFinancialInstitutionNames(), getSellerLegalDocuments()]);
    return <SellerRegistrationForm institutions={institutions} legalDocuments={legalDocuments} />;
}

export default async function SellerRegistrationPage() {
    // El idioma se toma de la ruta: sin él, next-intl lee las cabeceras y la página no puede prerenderizarse.
    const locale = await getRouteLocale();
    const t = await getTranslations({ locale, namespace: 'SellerRegistration' });
    return (
        <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-muted/30 via-background to-background">
            <div className="max-w-4xl mx-auto space-y-8">
                {/* Hero section */}
                <div className="text-center space-y-3">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold tracking-wide uppercase">
                        <Store className="h-3.5 w-3.5" />
                        {t('heroBadge')}
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                        {t('heroTitle')}
                    </h1>
                    <p className="text-muted-foreground max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
                        {t('heroDescription')}
                    </p>
                </div>

                {/* Benefits banner */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
                    <div className="flex items-center gap-3 p-3.5 rounded-xl border bg-card/60 backdrop-blur-xs shadow-xs">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                            <Store className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-foreground">{t('benefitChannelTitle')}</p>
                            <p className="text-[11px] text-muted-foreground">{t('benefitChannelText')}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 p-3.5 rounded-xl border bg-card/60 backdrop-blur-xs shadow-xs">
                        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                            <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-foreground">{t('benefitTaxTitle')}</p>
                            <p className="text-[11px] text-muted-foreground">{t('benefitTaxText')}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 p-3.5 rounded-xl border bg-card/60 backdrop-blur-xs shadow-xs">
                        <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                            <Users className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-foreground">{t('benefitReviewTitle')}</p>
                            <p className="text-[11px] text-muted-foreground">{t('benefitReviewText')}</p>
                        </div>
                    </div>
                </div>

                {/* ECOMM-134: registro privado para talleres del cantón Cevallos. */}
                <div className="max-w-3xl mx-auto">
                    <CevallosNotice />
                </div>

                {/* Main Form */}
                <Suspense fallback={<FormSkeleton />}>
                    <RegistrationForm />
                </Suspense>
            </div>
        </div>
    );
}
