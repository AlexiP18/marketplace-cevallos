'use client';

import {useId, useState, type ReactNode} from 'react';
import {SlidersHorizontal, ChevronDown} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';

/**
 * Barra lateral de filtros. En escritorio queda fija bajo el encabezado y, si sus filtros no caben en la pantalla, se
 * desplaza por su cuenta (ECOMM-117); antes los últimos filtros quedaban fuera de alcance.
 */
export function FilterPanel({children}: {children: ReactNode}) {
    const title = useTranslations('FootwearFilters')('title');
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <aside className="rounded-2xl border bg-card p-1 lg:col-span-1 lg:p-5 lg:sticky lg:self-start lg:overflow-y-auto lg:overscroll-contain search-filter-panel" data-filter-panel>
            <h2 className="mb-4 hidden items-center gap-2 font-semibold lg:flex"><SlidersHorizontal className="size-4 shrink-0 text-primary" aria-hidden="true"/>{title}</h2>
            <Button variant="ghost" className="w-full justify-between lg:hidden" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
                <span className="inline-flex items-center gap-2"><SlidersHorizontal className="size-4" aria-hidden="true"/>{title}</span>
                <ChevronDown className={`size-4 ${open ? 'rotate-180' : ''}`} aria-hidden="true"/>
            </Button>
            <div id={id} className={`${open ? 'block' : 'hidden'} space-y-6 p-3 lg:block lg:p-0`}>{children}</div>
        </aside>
    );
}
