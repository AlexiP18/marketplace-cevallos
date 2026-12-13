import type {Metadata} from 'next';
import {Clock, LifeBuoy, Mail, MessageCircle, Phone, type LucideIcon} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {SITE_NAME, buildCanonicalUrl} from '@/config/metadata';
import {routing} from '@/platform/i18n/routing';
import {getRouteLocale} from '@/platform/i18n/server';
import {toOgLocale} from '@/platform/i18n/locale-utils';
import {getSupportCenter} from '../data';
import {supportContactLinks, type SupportLinkKind} from '../contact-links';
import {FaqBrowser} from '../components/faq-browser';

const LINK_ICONS: Record<SupportLinkKind, LucideIcon> = {email: Mail, phone: Phone, whatsapp: MessageCircle};

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Support'});
    const description = t('metaDescription', {siteName: SITE_NAME});
    return {
        title: t('pageTitle'),
        description,
        alternates: {
            canonical: buildCanonicalUrl(`/${locale}/help`),
            languages: Object.fromEntries(routing.locales.map(l => [l, buildCanonicalUrl(`/${l}/help`)])),
        },
        openGraph: {title: `${t('pageTitle')} | ${SITE_NAME}`, description, type: 'website', locale: toOgLocale(locale), url: buildCanonicalUrl(`/${locale}/help`)},
    };
}

/**
 * Ayuda y soporte (ECOMM-85): preguntas frecuentes de compradores y talleres, que edita el superadministrador, y
 * contactos de soporte técnico. Sin contactos configurados no se muestra esa sección.
 */
export default async function SupportPage() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Support'});
    const {buyer, seller, supportContact} = await getSupportCenter();
    const links = supportContactLinks(supportContact);
    const hours = supportContact?.hours?.trim();

    return <div className="container mx-auto px-4 py-10">
        <header className="mb-10 flex items-start gap-3">
            <LifeBuoy className="mt-1 size-7 shrink-0 text-primary" aria-hidden="true"/>
            <div>
                <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{t('title')}</h1>
                <p className="mt-2 max-w-2xl text-muted-foreground">{t('subtitle')}</p>
            </div>
        </header>
        {/* ECOMM-213: temas y búsqueda; los contactos van junto a los temas en escritorio y al final en el celular. */}
        <FaqBrowser faqs={[...buyer.map(faq => ({...faq, audience: 'buyer' as const})), ...seller.map(faq => ({...faq, audience: 'seller' as const}))]}>
            {links.length > 0 && <aside aria-label={t('contactTitle')}>
                <div className="space-y-4 rounded-2xl border bg-card p-5">
                    <div>
                        <p className="text-lg font-semibold">{t('contactTitle')}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{t('contactBody')}</p>
                    </div>
                    <ul className="space-y-3 text-sm">
                        {links.map(link => {
                            const Icon = LINK_ICONS[link.kind];
                            return <li key={link.kind}>
                                <a href={link.href} {...(link.kind === 'whatsapp' ? {target: '_blank', rel: 'noopener noreferrer'} : {})}
                                   className="flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                                    <Icon className="size-4 shrink-0 text-primary" aria-hidden="true"/>
                                    <span className="min-w-0">
                                        <span className="block text-xs text-muted-foreground">{t(link.kind)}</span>
                                        <span className="block break-all font-medium">{link.label}</span>
                                    </span>
                                </a>
                            </li>;
                        })}
                    </ul>
                    {hours && <p className="flex gap-2 text-sm text-muted-foreground"><Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true"/><span><span className="sr-only">{t('hours')}: </span>{hours}</span></p>}
                </div>
            </aside>}
        </FaqBrowser>
    </div>;
}
