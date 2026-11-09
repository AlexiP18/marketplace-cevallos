import Image from 'next/image';
import {Store, Phone, ChevronDown} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {cacheLife, cacheTag} from 'next/cache';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {getRouteLocale} from '@/platform/i18n/server';

interface Workshop {
    id: string;
    businessName: string;
    address: string;
    contactPhone: string;
    logo: {preview: string} | null;
}

// The base Vendure introspection does not include the multivendor plugin's public extension.
const WorkshopsQuery = parse(`query StorefrontWorkshops {
    activeSellerProfiles(options: {take: 12, sort: {businessName: ASC}}) {
        items { id businessName address contactPhone logo { preview } }
    }
}`) as TadaDocumentNode<{activeSellerProfiles: {items: Workshop[]}}, Record<string, never>>;

async function getWorkshops(locale: string) {
    'use cache';
    cacheLife('minutes');
    cacheTag('seller-profiles');
    return (await query(WorkshopsQuery, undefined, {languageCode: locale})).data.activeSellerProfiles.items;
}

export async function WorkshopDirectory() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Workshops'});
    const workshops = await getWorkshops(locale);
    if (!workshops.length) return null;
    return <section id="talleres" className="container mx-auto px-4 py-10 md:py-12">
        <h2 className="text-2xl font-semibold tracking-tight">{t('title')}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t('description')}</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workshops.map(workshop => <li key={workshop.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-center gap-4">
                    <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white">
                        {workshop.logo ? <Image src={workshop.logo.preview} alt="" fill sizes="56px" className="object-contain p-1"/> : <Store className="size-6 text-slate-600" aria-hidden="true"/>}
                    </div>
                    <h3 className="font-semibold leading-snug">{workshop.businessName}</h3>
                </div>
                <details className="mt-4 text-sm">
                    <summary className="flex cursor-pointer items-center justify-between gap-3 rounded py-2 font-medium underline-offset-4 hover:underline">{t('contact')}<ChevronDown className="size-4" aria-hidden="true"/></summary>
                    <address className="mt-2 space-y-2 not-italic text-muted-foreground">
                        <p>{workshop.address}</p>
                        {/^[+\d\s()-]+$/.test(workshop.contactPhone) && <a href={`tel:${workshop.contactPhone.replace(/[^+\d]/g, '')}`} className="inline-flex items-center gap-2 font-medium text-primary underline underline-offset-4" aria-label={`${t('phone')}: ${workshop.businessName}`}><Phone className="size-4" aria-hidden="true"/>{workshop.contactPhone}</a>}
                    </address>
                </details>
            </li>)}
        </ul>
    </section>;
}
