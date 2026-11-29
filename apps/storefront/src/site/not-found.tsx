import {getRouteLocale} from '@/platform/i18n/server';
import {Button} from '@/components/ui/button';
import {Home, SearchX, ShoppingBag, Store} from 'lucide-react';
import {Link} from '@/platform/i18n/navigation';
import {getTranslations} from 'next-intl/server';
import {getTopCollections} from '@/features/collections/data';

export default async function NotFound() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'NotFound'});
    let collections: {id: string; name: string; slug: string}[] = [];
    try {
        collections = await getTopCollections(locale);
    } catch {
        // Si las colecciones no cargan, los accesos principales mantienen navegable la pagina.
    }

    return (
        <div className="container mx-auto flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12 sm:py-16">
            <section className="w-full max-w-2xl rounded-2xl border bg-card p-6 shadow-xs sm:p-10">
                <div className="flex flex-col items-start gap-6">
                    <div className="flex w-full items-center justify-between gap-4 border-b pb-5">
                        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                            {t('eyebrow')}
                        </p>
                        <div className="flex size-11 items-center justify-center rounded-xl border bg-muted text-muted-foreground">
                            <SearchX className="size-5" aria-hidden="true" />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <p
                            className="font-display text-6xl font-extrabold leading-none tracking-tight text-primary sm:text-7xl"
                            aria-hidden="true"
                        >
                            404
                        </p>
                        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                            {t('title')}
                        </h1>
                        <p className="max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                            {t('message')}
                        </p>
                    </div>

                    <nav
                        aria-label={t('quickLinksLabel')}
                        className="flex w-full flex-wrap items-center gap-3 pt-1"
                    >
                        <Button nativeButton={false} render={<Link href="/" />} size="lg">
                            <Home className="mr-2 size-4" aria-hidden="true" />
                            {t('goHome')}
                        </Button>
                        <Button nativeButton={false} render={<Link href="/search" />} variant="outline" size="lg">
                            <ShoppingBag className="mr-2 size-4" aria-hidden="true" />
                            {t('browseProducts')}
                        </Button>
                        <Button nativeButton={false} render={<Link href="/workshops" />} variant="outline" size="lg">
                            <Store className="mr-2 size-4" aria-hidden="true" />
                            {t('exploreWorkshops')}
                        </Button>
                    </nav>

                    {collections.length > 0 && (
                        <div className="w-full border-t pt-6">
                            <p className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                                {t('popularCollections')}
                            </p>
                            <div className="flex flex-wrap gap-2.5">
                                {collections.slice(0, 6).map(collection => (
                                    <Button
                                        key={collection.id}
                                        render={<Link href={`/collection/${collection.slug}`} />}
                                        nativeButton={false}
                                        variant="outline"
                                        size="default"
                                        className="rounded-full"
                                    >
                                        {collection.name}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
