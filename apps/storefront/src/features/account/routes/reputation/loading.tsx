import {Skeleton} from '@/components/ui/skeleton';

export default function ReputationLoading() {
    return <div className="space-y-6">
        <Skeleton className="h-9 w-56"/>
        <Skeleton className="h-28 w-full rounded-xl"/>
        <Skeleton className="h-6 w-32"/>
        <Skeleton className="h-24 w-full rounded-xl"/>
    </div>;
}
