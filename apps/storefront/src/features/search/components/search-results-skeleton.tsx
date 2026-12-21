import {ProductGridSkeleton} from '@/features/products/product-grid-skeleton';

export function SearchResultsSkeleton() {
    return (
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-4">
            {/* Filters Sidebar */}
            <aside className="lg:col-span-1">
                <div className="h-14 animate-pulse rounded-lg bg-muted lg:h-64" />
            </aside>

            {/* Product Grid */}
            <div className="lg:col-span-3">
                <ProductGridSkeleton />
            </div>
        </div>
    );
}
