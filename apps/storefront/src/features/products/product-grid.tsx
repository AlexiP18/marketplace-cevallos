import {ResultOf, readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from './graphql';
import {ProductCard} from './components/product-card';
import {Pagination} from './components/pagination';
import {SortDropdown} from '@/features/search/sort-dropdown';
import {SearchProductsQuery} from '@/features/search/graphql';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';
import {getProductWhatsappContacts, getProductWorkshops} from '@/features/seller/workshops/data';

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
    const [whatsapp, workshops] = await Promise.all([getProductWhatsappContacts(productIds), getProductWorkshops(productIds)]);
    const totalPages = Math.ceil(searchResult.totalItems / take);

    if (!searchResult.items.length) {
        return (
            <div className="text-center py-12">
                <p className="text-muted-foreground">{t('noProductsFound')}</p>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                    {t('productCount', {count: searchResult.totalItems})}
                </p>
                <SortDropdown/>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
                {searchResult.items.map((product, i) => (
                    <ProductCard key={'product-grid-item' + i} product={product} whatsapp={whatsapp[readFragment(ProductCardFragment, product).productId]}
                                 workshop={workshops[readFragment(ProductCardFragment, product).productId]}/>
                ))}
            </div>

            {totalPages > 1 && (
                <Pagination currentPage={currentPage} totalPages={totalPages}/>
            )}
        </div>
    );
}
