import {getRouteLocale} from '@/platform/i18n/server';
import {cacheLife, cacheTag} from 'next/cache';
import {getTopCollections} from '@/features/collections/data';
import {NavigationLink} from '@/site/navigation/navigation-link';
import {getTranslations} from 'next-intl/server';
import {Store} from 'lucide-react';
import Image from 'next/image';
import {getShowcasePhotos} from '@/features/products/showcase-photos';
import {TuckPile} from '@/site/footer/tuck-pile';
import {handFont} from '@/site/footer/hand-font';

/** Enlaces del pie: 32 px de alto, para tocarlos sin errar en el celular. */
const LINK = 'inline-flex min-h-8 items-center text-slate-200 underline-offset-4 hover:text-white hover:underline';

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
    const [collections, photos] = await Promise.all([getTopCollections(locale), getShowcasePhotos(locale, 4)]);

    return (
        <footer className="storefront-footer mt-auto">
            {/* ECOMM-213: fotos de productos publicados, una nota y un boceto, metidos detrás del panel de enlaces. */}
            <TuckPile
                photos={photos}
                helpHref={`/${locale}/help`}
                handFont={handFont.variable}
                labels={{
                    headline: [t('headlineFirst'), t('headlineSecond')],
                    intro: t('description'),
                    note: [t('noteFirst'), t('noteSecond'), t('noteThird')],
                    sketch: t('sketch'), sketchSize: t('sketchSize'), sketchSole: t('sketchSole'), sketchUpper: t('sketchUpper'),
                    help: t('help'),
                }}
            />
            <div className="relative border-t border-white/15 bg-slate-950">
            <div className="container mx-auto px-4 py-12">
                <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
                    <div className="col-span-2 md:col-span-1">
                        <NavigationLink href="/" className="mb-4 inline-block rounded-md bg-white p-3">
                            <Image src="/brand/calzarte-wordmark.svg" alt="CalzArte — GAD Cevallos Hub" width={1320} height={379} className="h-auto w-44" unoptimized/>
                        </NavigationLink>
                        <p className="font-display text-lg font-bold leading-snug"><span className="block">{t('taglineFirst')}</span><span className="block">{t('taglineSecond')}</span><span className="block text-slate-400">{t('taglineThird')}</span></p>
                    </div>

                    <div>
                        <p className="text-sm font-semibold mb-4">{t('categories')}</p>
                        <ul className="space-y-1 text-sm">
                            {collections.map((collection) => (
                                <li key={collection.id}>
                                    <NavigationLink
                                        href={`/collection/${collection.slug}`}
                                        className={LINK}
                                    >
                                        {collection.name}
                                    </NavigationLink>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <p className="text-sm font-semibold mb-4">{t('customer')}</p>
                        <ul className="space-y-1 text-sm">
                            <li>
                                <NavigationLink
                                    href="/search"
                                    className={LINK}
                                >
                                    {t('shopAll')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/workshops"
                                    className={LINK}
                                >
                                    {t('workshops')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/account/orders"
                                    className={LINK}
                                >
                                    {t('orders')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/account/profile"
                                    className={LINK}
                                >
                                    {t('account')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/help"
                                    className={LINK}
                                >
                                    {t('help')}
                                </NavigationLink>
                            </li>
                            <li>
                                <NavigationLink
                                    href="/tratamiento-de-datos"
                                    className={LINK}
                                >
                                    {t('dataPolicy')}
                                </NavigationLink>
                            </li>
                        </ul>
                    </div>

                    <div className="col-span-2 rounded-2xl border border-white/15 bg-white/5 p-5 md:col-span-1">
                        <Store className="mb-3 size-5 text-primary" aria-hidden="true"/>
                        <p className="font-semibold">{t('makersTitle')}</p>
                        <p className="mt-2 text-sm leading-relaxed text-slate-300">{t('makersDescription')}</p>
                        <NavigationLink href="/seller-registration" className="mt-3 inline-flex min-h-8 items-center text-sm font-semibold underline underline-offset-4">{t('joinMarketplace')}</NavigationLink>
                    </div>
                </div>

                {/* Bottom Section */}
                <div
                    className="mt-12 flex flex-col items-start justify-between gap-2 border-t border-white/15 pt-8 text-sm text-slate-400 md:flex-row md:items-center md:gap-4">
                    <Copyright/>
                    <span>Cevallos · Tungurahua · Ecuador</span>
                </div>
            </div>
            </div>
        </footer>
    );
}
