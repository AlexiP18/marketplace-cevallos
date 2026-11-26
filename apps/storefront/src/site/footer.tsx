import {getRouteLocale} from '@/platform/i18n/server';
import {cacheLife, cacheTag} from 'next/cache';
import {getTopCollections} from '@/features/collections/data';
import {NavigationLink} from '@/site/navigation/navigation-link';
import {getTranslations} from 'next-intl/server';
import {Store} from 'lucide-react';
import Image from 'next/image';


const COPYRIGHT_YEAR = 2026;

async function Copyright() {
    'use cache'
    cacheLife('days');

    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Footer'});

    return (
        <div>
            &copy; {COPYRIGHT_YEAR} {t('copyright')}
        </div>
    )
}

export async function Footer() {
    'use cache'
    cacheLife('days');

    const locale = await getRouteLocale();
    cacheTag(`footer-${locale}`);

    const t = await getTranslations({locale, namespace: 'Footer'});
    const collections = await getTopCollections(locale);

    return (
        <footer className="border-t border-border mt-auto">
            <div className="container mx-auto px-4 py-12">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                    <div className="md:col-span-1">
                        <NavigationLink href="/" className="mb-4 inline-block rounded-md bg-white p-3">
                            <Image src="/brand/calzarte-wordmark.svg" alt="CalzArte — GAD Cevallos Hub" width={1320} height={379} className="h-auto w-44" unoptimized/>
                        </NavigationLink>
                        <p className="text-sm text-muted-foreground text-balance leading-relaxed">
                            {t('description')}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm font-semibold mb-4">{t('categories')}</p>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                            {collections.map((collection) => (
                                <li key={collection.id}>
                                    <NavigationLink
                                        href={`/collection/${collection.slug}`}
                                        className="hover:text-foreground transition-colors"
                                    >
                                        {collection.name}
                                    </NavigationLink>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <p className="text-sm font-semibold mb-4">{t('customer')}</p>
                        <ul className="space-y-2 text-sm text-muted-foreground">
                            <li>
                                <NavigationLink
                                    href="/search"
                                    className="hover:text-foreground transition-colors"
                                >
                                    {t('shopAll')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/account/orders"
                                    className="hover:text-foreground transition-colors"
                                >
                                    {t('orders')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/account/profile"
                                    className="hover:text-foreground transition-colors"
                                >
                                    {t('account')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/help"
                                    className="hover:text-foreground transition-colors"
                                >
                                    {t('help')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/tratamiento-de-datos"
                                    className="hover:text-foreground transition-colors"
                                >
                                    {t('dataPolicy')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/seller-registration"
                                    className="hover:text-foreground transition-colors text-primary font-medium flex items-center gap-1.5"
                                >
                                    <Store className="h-3.5 w-3.5" />
                                    {t('joinMarketplace')}
                                </NavigationLink>
                            </li>
                        </ul>
                    </div>

                    <div className="rounded-2xl border bg-muted/50 p-5">
                        <Store className="mb-3 size-5 text-primary" aria-hidden="true"/>
                        <p className="font-semibold">{t('makersTitle')}</p>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t('makersDescription')}</p>
                        <NavigationLink href="/seller-registration" className="mt-4 inline-block text-sm font-semibold underline underline-offset-4">{t('joinMarketplace')}</NavigationLink>
                    </div>
                </div>

                {/* Bottom Section */}
                <div
                    className="mt-12 pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
                    <Copyright/>
                    <span>Cevallos · Tungurahua · Ecuador</span>
                </div>
            </div>
        </footer>
    );
}
