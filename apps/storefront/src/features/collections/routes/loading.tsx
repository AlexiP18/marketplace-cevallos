import {RackBandSkeleton} from '@/features/collections/rack-band';
import {ProductGridSkeleton} from '@/features/products/product-grid-skeleton';

export default function CollectionLoading() {
    return (
        <>
            <RackBandSkeleton/>
            <div className="container mx-auto grid grid-cols-1 gap-x-8 gap-y-4 px-4 pb-12 pt-5 lg:grid-cols-4 lg:pt-8">
                {/* Filters Sidebar Skeleton */}
                <aside className="lg:col-span-1">
                    <div className="h-14 animate-pulse rounded-lg bg-muted lg:h-64" />
                </aside>

                {/* Product Grid Skeleton */}
                <div className="lg:col-span-3">
                    <ProductGridSkeleton />
                </div>
            </div>
        </>
    );
}
