import type {Metadata} from 'next';
import {Suspense} from 'react';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {Skeleton} from '@/components/ui/skeleton';
import {getLegalDocument} from '../data';
import {LegalBlocks} from '../legal-document-view';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Legal'});
    return {title: t('policyTitle'), description: t('policyDescription')};
}

/**
 * El texto se transmite dentro de Suspense: si la API no responde, su caché dura segundos y no puede formar parte de
 * la página prerenderizada.
 */
async function PolicyContent({locale}: {locale: string}) {
    const t = await getTranslations({locale, namespace: 'Legal'});
    const document = await getLegalDocument('PERSONAL_DATA_POLICY');
    if (!document) return <p role="alert" className="mt-6 text-destructive">{t('unavailable')}</p>;
    return <>
        <p className="mt-2 text-xs text-muted-foreground">{t('version', {version: document.version})} · <span className="break-all font-mono">{t('fingerprint', {hash: document.hash})}</span></p>
        {locale !== 'es' && <p className="mt-4 rounded-md border bg-muted/40 p-3 text-sm">{t('spanishOnly')}</p>}
        <div className="mt-8">{document.pages.map((page, index) => <LegalBlocks key={index} blocks={page}/>)}</div>
    </>;
}

/** ECOMM-134: política de tratamiento de datos personales del marketplace, con su versión y su huella. */
export default async function DataPolicyPage() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Legal'});
    return <article className="container mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold tracking-tight">{t('policyTitle')}</h1>
        <Suspense fallback={<div className="mt-8 space-y-3"><Skeleton className="h-4 w-1/2"/><Skeleton className="h-24 w-full"/><Skeleton className="h-24 w-full"/></div>}>
            <PolicyContent locale={locale}/>
        </Suspense>
    </article>;
}
