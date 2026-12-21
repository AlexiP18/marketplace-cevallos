import type {Metadata} from 'next';
import { Suspense } from 'react';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {BoxLabel, BoxLabelSkeleton} from '@/features/authentication/box-label';
import {Stockroom} from '@/features/authentication/stockroom';
import {earlyError} from '@/features/authentication/early-errors';
import { ResetPasswordForm } from './reset-password-form';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations({locale: await getRouteLocale(), namespace: 'Auth'});
    return {title: t('resetYourPassword'), description: t('resetYourPasswordDescription')};
}

/** ECOMM-245: el error de un envío anterior a la carga vuelve como código, junto al enlace (ver `early-submit.ts`). */
async function ResetPasswordContent({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
    const params = await searchParams;
    const error = earlyError('resetPassword', params?.error);
    const errors = await getTranslations({locale: await getRouteLocale(), namespace: 'Errors'});
    return <ResetPasswordForm token={typeof params?.token === 'string' && params.token ? params.token : null} initialError={error && errors(error)}/>;
}

export default async function ResetPasswordPage({searchParams}: PageProps<'/[locale]/reset-password'>) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Auth'});
    return (
        <Stockroom locale={locale}>
            <Suspense fallback={<BoxLabel title={t('resetYourPassword')}><BoxLabelSkeleton/></BoxLabel>}>
                <ResetPasswordContent searchParams={searchParams}/>
            </Suspense>
        </Stockroom>
    );
}
