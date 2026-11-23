'use client';

import {ComponentProps} from 'react';
import {Link, usePathname} from '@/platform/i18n/navigation';
import {cn} from '@/lib/utils';
import {headerNavLinkClass} from './header-nav-styles';
import {isActiveNavPath} from './active-path.mjs';

/** Colección del menú (Hombre, Mujer…): misma presentación y estado activo que el resto de la barra (ECOMM-115). */
export function NavbarLink({href, className, ...rest}: ComponentProps<typeof Link> & {href: string}) {
    // `usePathname` de next-intl devuelve la ruta sin el idioma, igual que `href`.
    const isActive = isActiveNavPath(usePathname(), href);
    return <Link aria-current={isActive ? 'page' : undefined} className={cn(headerNavLinkClass, className)} href={href} {...rest}/>;
}
