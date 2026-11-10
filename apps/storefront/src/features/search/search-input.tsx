'use client';

import {useState, useEffect, useTransition} from 'react';
import {useSearchParams} from 'next/navigation';
import {useRouter} from '@/platform/i18n/navigation';
import {Search} from 'lucide-react';
import {Input} from '@/components/ui/input';
import {useTranslations} from 'next-intl';

export function SearchInput({className = "w-64"}: {className?: string}) {
    const t = useTranslations('Search');
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();
    const [searchValue, setSearchValue] = useState(searchParams.get('q') || '');

    useEffect(() => {
        setSearchValue(searchParams.get('q') || '');
    }, [searchParams]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchValue.trim()) return;
        startTransition(() => {
            router.push(searchParams.get("modo") === "b2b"
                ? `/storefront/catalogo?modo=b2b&q=${encodeURIComponent(searchValue.trim())}`
                : `/search?q=${encodeURIComponent(searchValue.trim())}`);
        });
    };

    return (
        <form onSubmit={handleSubmit} className={`relative ${className}`} role="search">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"/>
            <Input
                type="search"
                placeholder={t('placeholder')}
                className="h-12 w-full rounded-xl border-0 bg-white dark:bg-white pl-10 pr-14 text-slate-900 placeholder:text-slate-500 ring-1 ring-slate-300 focus-visible:ring-2 focus-visible:ring-amber-500"
                aria-label={t('placeholder')}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                disabled={isPending}
            />
            <button type="submit" aria-label={t('title')} disabled={isPending} className="absolute right-1 top-1 flex size-10 items-center justify-center rounded-lg bg-amber-300 text-slate-900 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2">
                <Search className="size-4" aria-hidden="true"/>
            </button>
        </form>
    );
}
