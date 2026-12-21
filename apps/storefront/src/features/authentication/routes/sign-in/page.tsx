import type {Metadata} from 'next';
import {Suspense} from 'react';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {LoginForm} from "./login-form";
import {BoxLabel, BoxLabelSkeleton} from '@/features/authentication/box-label';
import {Stockroom} from '@/features/authentication/stockroom';
import {earlyError} from '@/features/authentication/early-errors';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Auth'});
    return {
        title: t('pageTitle'),
    };
}

async function SignInContent({searchParams}: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const resolvedParams = await searchParams;
    const redirectTo = resolvedParams?.redirectTo as string | undefined;
    // ECOMM-245: el error de un envío anterior a la carga vuelve como código (ver `early-submit.ts`).
    const error = earlyError('signIn', resolvedParams?.error);
    const errors = await getTranslations({locale: await getRouteLocale(), namespace: 'Errors'});

    return <LoginForm redirectTo={redirectTo} passwordReset={resolvedParams?.reset === '1'} initialError={error && errors(error)}/>;
}

/** Ingresar (ECOMM-245): la etiqueta de una caja de calzado es el formulario, entre las cajas de modelos publicados. */
export default async function SignInPage({searchParams}: PageProps<'/[locale]/sign-in'>) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Auth'});

    return <Stockroom locale={locale}>
        <BoxLabel title={t('signIn')}>
            <Suspense fallback={<BoxLabelSkeleton/>}>
                <SignInContent searchParams={searchParams}/>
            </Suspense>
        </BoxLabel>
    </Stockroom>;
}
