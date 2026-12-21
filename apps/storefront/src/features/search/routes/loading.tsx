import {RackBandSkeleton} from '@/features/collections/rack-band';
import { SearchResultsSkeleton } from '@/features/search/components/search-results-skeleton';

export default function SearchLoading() {
    return (
        <>
            <RackBandSkeleton/>
            <div className="container mx-auto px-4 pb-12 pt-5 lg:pt-8">
                <SearchResultsSkeleton />
            </div>
        </>
    );
}
