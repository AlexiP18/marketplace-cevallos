export function ProductGridSkeleton() {
    return (
        <div className="space-y-4 lg:space-y-8">
            <div className="flex h-11 items-center justify-between lg:h-9">
                <div className="h-5 w-32 bg-muted animate-pulse rounded" />
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
                {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="bg-card rounded-lg overflow-hidden border border-border">
                        <div className="aspect-square bg-muted animate-pulse" />
                        <div className="p-4 space-y-2">
                            <div className="h-5 bg-muted animate-pulse rounded w-3/4" />
                            <div className="h-6 bg-muted animate-pulse rounded w-1/2" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
