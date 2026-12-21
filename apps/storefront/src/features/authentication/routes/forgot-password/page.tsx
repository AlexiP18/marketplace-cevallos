import type {Metadata} from 'next';
import {Suspense} from 'react';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {BoxLabel, BoxLabelSkeleton} from '@/features/authentication/box-label';
import {earlyError} from '@/features/authentication/early-errors';
import {Stockroom} from '@/features/authentication/stockroom';
import { ForgotPasswordForm } from './forgot-password-form';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Auth'});
    return {
        title: t('forgotPasswordPageTitle'),
    };
}

/** ECOMM-245: un envío anterior a la carga vuelve con `?sent=1` o con el código del error (ver `early-submit.ts`). */
async function ForgotPasswordContent({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
    const params = await searchParams;
    const error = earlyError('forgotPassword', params?.error);
    const errors = await getTranslations({locale: await getRouteLocale(), namespace: 'Errors'});
    return <ForgotPasswordForm sent={params?.sent === '1'} initialError={error && errors(error)}/>;
}

export default async function ForgotPasswordPage({searchParams}: PageProps<'/[locale]/forgot-password'>) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Auth'});
    return (
        <Stockroom locale={locale}>
            <Suspense fallback={<BoxLabel title={t('forgotPasswordTitle')}><BoxLabelSkeleton/></BoxLabel>}>
                <ForgotPasswordContent searchParams={searchParams}/>
            </Suspense>
        </Stockroom>
    );
}
