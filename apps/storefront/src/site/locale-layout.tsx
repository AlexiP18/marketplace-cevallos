import type {Metadata, Viewport} from "next";
import {locale as rootLocale} from "next/root-params";
import {hasLocale, NextIntlClientProvider} from "next-intl";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import localFont from "next/font/local";
import {getMessages, getTranslations, setRequestLocale} from "next-intl/server";
import {notFound} from "next/navigation";
import {routing} from "@/platform/i18n/routing";
import {toOgLocale} from "@/platform/i18n/locale-utils";
import {getRouteLocale} from "@/platform/i18n/server";
import {Toaster} from "@/components/ui/sonner";
import {StaleDeploymentGuard} from "@/platform/stale-deployment-guard";
import {Navbar} from '@/site/navigation/navbar';
import {Footer} from "@/site/footer";
import {ThemeProvider} from "@/site/providers/theme-provider";
import {ShoppingExperience} from '@/features/shopping/experience';
import {OfflineNotice} from '@/features/shopping/offline-notice';
import {GlobalReservationTimer} from '@/features/orders/reservation-countdown';
import {CampaignBanner} from '@/features/campaigns/campaign-banner';
import {Suspense} from 'react';
import {SITE_NAME, SITE_URL} from "@/config/metadata";

// Plus Jakarta Sans va en el repositorio (licencia OFL en ./fonts/OFL.txt) y no se descarga de Google Fonts al compilar:
// en la máquina de producción esa descarga falló de forma persistente y bloqueó el despliegue (ECOMM-119).
const displayFont = localFont({
    variable: '--font-jakarta',
    display: 'swap',
    src: [
        {path: './fonts/plus-jakarta-sans-700-latin.woff2', weight: '700', style: 'normal'},
        {path: './fonts/plus-jakarta-sans-800-latin.woff2', weight: '800', style: 'normal'},
    ],
});

export function generateStaticParams() {
    return routing.locales.map((locale) => ({locale}));
}

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const ogLocale = toOgLocale(locale);
    const t = await getTranslations({locale, namespace: 'Common'});

    return {
        metadataBase: new URL(SITE_URL),
        icons: {
            icon: [
                {url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon'},
                {url: '/favicon.svg', type: 'image/svg+xml'},
            ],
            apple: [{url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png'}],
        },
        title: {
            default: SITE_NAME,
            template: `%s | ${SITE_NAME}`,
        },
        description: t('siteDescription', {siteName: SITE_NAME}),
        openGraph: {
            type: "website",
            siteName: SITE_NAME,
            locale: ogLocale,
        },
        twitter: {
            card: "summary_large_image",
        },
        robots: {
            index: true,
            follow: true,
            googleBot: {
                index: true,
                follow: true,
                "max-video-preview": -1,
                "max-image-preview": "large",
                "max-snippet": -1,
            },
        },
        alternates: {
            languages: Object.fromEntries(
                routing.locales.map((l) => [l, `/${l}`])
            ),
        },
    };
}

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
    themeColor: [
        {media: "(prefers-color-scheme: light)", color: "#ffffff"},
        {media: "(prefers-color-scheme: dark)", color: "#000000"},
    ],
};

export default async function LocaleLayout({children}: {children: React.ReactNode}) {
    const locale = await rootLocale();

    if (!hasLocale(routing.locales, locale)) {
        notFound();
    }

    setRequestLocale(locale);
    const messages = await getMessages({locale});
    const common = await getTranslations({locale, namespace: 'Common'});

    return (
        <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
            <body
                className={`${displayFont.variable} antialiased flex flex-col min-h-screen`}
            >
                <NextIntlClientProvider locale={locale} messages={messages}>
                    <StaleDeploymentGuard />
                    <ThemeProvider>
                      <ShoppingExperience>
                        <a href="#main-content" className="skip-link">{common('skipToContent')}</a>
                        {/* ECOMM-235: campaña de temporada vigente, arriba del encabezado fijo. */}
                        <Suspense fallback={null}><CampaignBanner/></Suspense>
                        <Navbar />
                        <main id="main-content" className="min-w-0 flex-1">{children}</main>
                        <Footer/>
                        {/* ECOMM-123: el plazo de pago sigue a la vista en toda la tienda mientras haya una reserva. */}
                        {/* usePathname() solo existe al ejecutar: dentro de Suspense no bloquea el prerender de Next. */}
                        <Suspense fallback={null}><GlobalReservationTimer/></Suspense>
                        <Toaster/>
                        {/* ECOMM-229: aviso «Sin conexión» al perder la red. */}
                        <OfflineNotice/>
                      </ShoppingExperience>
                    </ThemeProvider>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
