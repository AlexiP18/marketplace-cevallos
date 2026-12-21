'use client';

import {useState, useEffect, useTransition} from 'react';
import {useSearchParams} from 'next/navigation';
import {usePathname, useRouter} from '@/platform/i18n/navigation';
import {Handshake, Search} from 'lucide-react';
import {Input} from '@/components/ui/input';
import {useWholesaleCatalogActive} from '@/features/catalog/wholesale-mode';
import {useTranslations} from 'next-intl';

export function SearchInput({className = "w-64"}: {className?: string}) {
    const t = useTranslations('Search');
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();
    const pathname = usePathname();
    // ECOMM-117: en Mayorista B2B el buscador del encabezado busca en el catálogo mayorista y lo indica con su color.
    const wholesale = useWholesaleCatalogActive() && searchParams.get('modo') === 'b2b';
    const [searchValue, setSearchValue] = useState(searchParams.get('q') || '');

    useEffect(() => {
        setSearchValue(searchParams.get('q') || '');
    }, [searchParams]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const term = searchValue.trim();
        if (wholesale) {
            // Se queda en el catálogo mayorista con sus filtros; vaciarlo muestra de nuevo todos los modelos.
            const params = new URLSearchParams(searchParams.toString());
            params.delete('page');
            if (term) params.set('q', term); else params.delete('q');
            startTransition(() => router.push(`${pathname}?${params.toString()}`, {scroll: false}));
            return;
        }
        if (!term) {
            if (pathname === '/search' && searchParams.get('q')) {
                const params = new URLSearchParams(searchParams.toString());
                params.delete('q');
                params.delete('page');
                const qs = params.toString();
                startTransition(() => router.push(qs ? `/search?${qs}` : '/search'));
            }
            return;
        }
        startTransition(() => {
            router.push(`/search?q=${encodeURIComponent(term)}`);
        });
    };

    return (
        <form onSubmit={handleSubmit} className={`relative ${className}`} role="search" data-wholesale={wholesale || undefined}>
            {wholesale
                ? <span className="pointer-events-none absolute left-2 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-md bg-[#C86428] px-2 py-1 text-xs font-bold text-white"><Handshake className="size-3.5" aria-hidden="true"/>B2B</span>
                : <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"/>}
            <Input
                type="search"
                placeholder={t(wholesale ? 'placeholderWholesale' : 'placeholder')}
                className={`h-12 w-full rounded-xl border-0 pr-14 text-ellipsis text-slate-900 placeholder:text-slate-500 focus-visible:ring-2 ${wholesale
                    ? 'bg-amber-50 dark:bg-amber-50 pl-20 ring-2 ring-[#C86428] focus-visible:ring-[#C86428]'
                    : 'bg-white dark:bg-white pl-10 ring-1 ring-slate-300 focus-visible:ring-amber-500'}`}
                aria-label={t(wholesale ? 'placeholderWholesale' : 'placeholder')}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                disabled={isPending}
            />
            <button type="submit" aria-label={t('title')} disabled={isPending} className={`absolute right-1 top-1 flex size-10 items-center justify-center rounded-lg disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 ${wholesale ? 'bg-[#C86428] text-white' : 'bg-amber-300 text-slate-900'}`}>
                <Search className="size-4" aria-hidden="true"/>
            </button>
        </form>
    );
}
