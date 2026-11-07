'use client';

import {useId, useState, type ReactNode} from 'react';
import {SlidersHorizontal, ChevronDown} from 'lucide-react';
import {Button} from '@/components/ui/button';

export function FilterPanel({title, children}: {title: string; children: ReactNode}) {
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <aside className="rounded-2xl border bg-card p-5 lg:col-span-1 lg:sticky lg:top-24 lg:self-start">
            <Button variant="ghost" className="w-full justify-between lg:hidden" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
                <span className="inline-flex items-center gap-2"><SlidersHorizontal className="size-4" aria-hidden="true"/>{title}</span>
                <ChevronDown className={`size-4 ${open ? 'rotate-180' : ''}`} aria-hidden="true"/>
            </Button>
            <div id={id} className={`${open ? 'block' : 'hidden'} space-y-6 pt-4 lg:block lg:pt-0`}>{children}</div>
        </aside>
    );
}
