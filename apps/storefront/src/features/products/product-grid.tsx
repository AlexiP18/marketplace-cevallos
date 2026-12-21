import {ResultOf, readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from './graphql';
import {ProductCard} from './components/product-card';
import {Pagination} from './components/pagination';
import {SortDropdown} from '@/features/search/sort-dropdown';
import {SearchProductsQuery} from '@/features/search/graphql';
import {Search} from 'lucide-react';
import {Link} from '@/platform/i18n/navigation';
import {buttonVariants} from '@/components/ui/button-variants';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {getProductWhatsappContacts, getProductWorkshops} from '@/features/seller/workshops/data';
import {getActiveCampaigns} from '@/features/campaigns/data';
import {campaignsByWorkshop} from '@/features/campaigns/pricing';
import {getProductCardStock} from './product-data';

interface ProductGridProps {
    productDataPromise: Promise<{
        data: ResultOf<typeof SearchProductsQuery>;
        token?: string;
    }>;
    currentPage: number;
    take: number;
}

export async function ProductGrid({productDataPromise, currentPage, take}: ProductGridProps) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Product'});
    const result = await productDataPromise;

    const searchResult = result.data.search;
    const productIds = searchResult.items.map(item => readFragment(ProductCardFragment, item).productId);
    // ECOMM-233: sin `await`; cada tarjeta espera estas existencias dentro de su propio `Suspense`.
    const stock = getProductCardStock(productIds);
    const [whatsapp, workshops, campaigns] = await Promise.all([getProductWhatsappContacts(productIds), getProductWorkshops(productIds), getActiveCampaigns().then(campaignsByWorkshop)]);
    const totalPages = Math.ceil(searchResult.totalItems / take);

    if (!searchResult.items.length) {
        return (
            <div className="py-12 text-center">
                <Search className="mx-auto mb-3 size-10 text-muted-foreground" aria-hidden="true"/>
                <p className="text-muted-foreground">{t('noProductsFound')}</p>
                <Link href="/search" className={buttonVariants({variant: 'outline', className: 'mt-4'})}>
                    {t('viewAllProducts')}
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-4 lg:space-y-8">
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                    {t('productCount', {count: searchResult.totalItems})}
                </p>
                <SortDropdown/>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
                {searchResult.items.map((product, i) => (
                    <ProductCard key={'product-grid-item' + i} product={product} whatsapp={whatsapp[readFragment(ProductCardFragment, product).productId]}
                                 workshop={workshops[readFragment(ProductCardFragment, product).productId]}
                                 campaign={campaigns[workshops[readFragment(ProductCardFragment, product).productId]?.workshopSlug ?? ''] ?? null} stock={stock}/>
                ))}
            </div>

            {totalPages > 1 && (
                <Pagination currentPage={currentPage} totalPages={totalPages}/>
            )}
        </div>
    );
}
