import type {Metadata} from 'next';
import {Suspense} from 'react';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import { RegistrationForm } from "./registration-form";
import Image from "next/image";
import { RegisterShowcase } from "./register-showcase";
import { getWorkshops } from "@/features/seller/workshops/data";
import { SITE_NAME } from "@/config/metadata";
import { Skeleton } from "@/components/ui/skeleton";
import {earlyError} from '@/features/authentication/early-errors';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Auth'});
    return {
        title: t('createAccount'),
    };
}

/** Reserva el alto del formulario mientras carga: correo, nombres, celular, identificación y las dos contraseñas. */
function RegistrationFormSkeleton() {
    return (
        <div className="space-y-5">
            {Array.from({length: 6}, (_, row) => (
                <div key={row} className="space-y-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-10 w-full" />
                </div>
            ))}
            <Skeleton className="h-11 w-full" />
        </div>
    );
}

async function RegisterContent({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
    const resolvedParams = await searchParams;
    const redirectTo = resolvedParams?.redirectTo as string | undefined;
    // ECOMM-245: el error de un envío anterior a la carga vuelve como código (ver `early-submit.ts`).
    const error = earlyError('register', resolvedParams?.error);
    const locale = await getRouteLocale();
    const message = error === 'phoneNumberValidation'
        ? (await getTranslations({locale, namespace: 'Auth'}))(error)
        : error && (await getTranslations({locale, namespace: 'Errors'}))(error);

    return <RegistrationForm redirectTo={redirectTo} initialError={message} />;
}

export default async function RegisterPage({searchParams}: PageProps<'/[locale]/register'>) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Auth'});

    // Talleres reales y activos; si no cargan, el panel se muestra sin ellos.
    const workshops = await getWorkshops(locale).then(list => list.map(workshop => workshop.businessName), () => []);

    return (
        <div className="container mx-auto px-4 py-8 lg:py-12">
            {/* ECOMM-213: formulario a la izquierda y lo que ofrece la cuenta a la derecha; en el celular, debajo. */}
            <section className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-xs lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
                <div className="min-w-0 px-5 py-8 sm:px-10 lg:py-12">
                    <span className="inline-block rounded-md bg-white px-2 py-1"><Image src="/brand/calzarte-horizontal.svg" alt={SITE_NAME} width={1318} height={471} className="h-auto w-28" unoptimized /></span>
                    <h1 className="mt-6 text-balance font-display text-3xl font-bold tracking-tight sm:text-4xl">{t('createAccount')}</h1>
                    <p className="mt-2 mb-7 text-pretty text-muted-foreground">{t('joinUs')}</p>
                    <Suspense fallback={<RegistrationFormSkeleton />}>
                        <RegisterContent searchParams={searchParams} />
                    </Suspense>
                </div>
                <RegisterShowcase workshops={workshops} />
            </section>
        </div>
    );
}
