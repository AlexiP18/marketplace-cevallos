import {Skeleton} from '@/components/ui/skeleton';

export default function WorkshopLoading() {
    return <div className="container mx-auto px-4 py-8">
        <Skeleton className="mb-6 h-5 w-48"/>
        <div className="mb-10 grid gap-6 rounded-2xl border p-5 md:grid-cols-[auto_1fr] md:p-8">
            <Skeleton className="size-24 rounded-xl md:size-32"/>
            <div className="space-y-3"><Skeleton className="h-8 w-2/3"/><Skeleton className="h-4 w-1/2"/><Skeleton className="h-8 w-3/4"/></div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
            {Array.from({length: 6}).map((_, i) => <Skeleton key={i} className="aspect-[3/4] w-full rounded-lg"/>)}
        </div>
    </div>;
}
