'use client';

import { Link, usePathname } from '@/platform/i18n/navigation';
import {ScrollToCurrent} from '@/components/ui/scroll-to-current';
import {cn} from '@/lib/utils';
import {Package, User, MapPin, ShieldCheck} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import {useTranslations} from 'next-intl';

const iconMap: Record<string, LucideIcon> = {
    Package,
    MapPin,
    User,
    ShieldCheck,
};

interface NavItem {
    href: string;
    labelKey: string;
    icon: string;
}

interface AccountNavLinksProps {
    items: NavItem[];
    layout: 'horizontal' | 'vertical';
}

export function AccountNavLinks({items, layout}: AccountNavLinksProps) {
    const pathname = usePathname();
    const t = useTranslations('Account');

    if (layout === 'horizontal') {
        // ECOMM-245: la pestaña actual queda a la vista y los bordes se desvanecen mientras hay más hacia un lado.
        return (
            <nav aria-label={t('pageTitle')} className="border-b border-border">
                <ScrollToCurrent className="scroll-fade flex gap-1 overflow-x-auto pb-px">
                    {items.map((item) => {
                        const isActive = pathname.startsWith(item.href);
                        const Icon = iconMap[item.icon];
                        return <li key={item.href} className="shrink-0">
                            <Link
                                href={item.href}
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(
                                    'flex min-h-11 items-center gap-2 px-3 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors',
                                    isActive
                                        ? 'border-primary text-foreground'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                )}
                            >
                                {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
                                {t(item.labelKey)}
                            </Link>
                        </li>;
                    })}
                </ScrollToCurrent>
            </nav>
        );
    }

    return (
        <nav aria-label={t('pageTitle')} className="space-y-1">
            {items.map((item) => {
                const isActive = pathname.startsWith(item.href);
                const Icon = iconMap[item.icon];
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                            'flex items-center gap-3 px-4 py-2 text-sm font-medium rounded-md transition-colors',
                            isActive
                                ? 'bg-accent text-accent-foreground'
                                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                        )}
                    >
                        {Icon && <Icon className="h-5 w-5" aria-hidden="true" />}
                        {t(item.labelKey)}
                    </Link>
                );
            })}
        </nav>
    );
}
