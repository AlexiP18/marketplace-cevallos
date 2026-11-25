import {getRouteLocale} from '@/platform/i18n/server';
import {cacheLife, cacheTag} from 'next/cache';
import {getTopCollections} from '@/features/collections/data';
import {NavbarLink} from '@/site/navigation/navbar/navbar-link';
import {CollectionIcon} from '@/features/collections/collection-icon';
import {getTranslations} from 'next-intl/server';

export async function NavbarCollections() {
    "use cache";
    cacheLife('days');

    const locale = await getRouteLocale();
    cacheTag(`navbar-collections-${locale}`);

    const collections = await getTopCollections(locale);
    const t = await getTranslations({locale, namespace: 'Navigation'});

    return (
        <nav aria-label={t('collections')}>
            <ul className="flex items-center gap-1">
                {collections.map((collection) => (
                    <li key={collection.slug}>
                        <NavbarLink href={`/collection/${collection.slug}`}>
                            <CollectionIcon slug={collection.slug}/>
                            {collection.name}
                        </NavbarLink>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
