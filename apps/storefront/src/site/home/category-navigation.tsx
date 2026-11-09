import {getTopCollections} from '@/features/collections/data';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {ArrowUpRight} from 'lucide-react';

export async function CategoryNavigation() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Home'});
    const categories = await getTopCollections(locale);
    if (!categories.length) return null;
    return <section className="container mx-auto px-4 pt-8 md:pt-10">
        <h2 className="mb-4 text-xl font-semibold">{t('categoriesTitle')}</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">{categories.slice(0,8).map(category =>
            <li key={category.id}><Link href={`/collection/${category.slug}`} className="category-choice"><span>{category.name}</span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/></Link></li>)}
        </ul>
    </section>;
}
