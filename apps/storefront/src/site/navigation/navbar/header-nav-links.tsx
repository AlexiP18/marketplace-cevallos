import NextLink from 'next/link';
import {Suspense, type ReactNode} from 'react';
import {getRouteLocale} from '@/platform/i18n/server';
import {cn} from '@/lib/utils';
import {getActiveCustomer} from '@/features/account/customer';
import {HeaderNavLink} from './header-nav-link';
import {headerNavLinkClass} from './header-nav-styles';

/**
 * Enlace del menú con el idioma. El estado activo depende de la ruta del navegador, así que se dibuja dentro de
 * `Suspense`; mientras tanto se ve el mismo enlace sin marcar.
 */
export async function HeaderNav({href, className, children}: {href: string; className?: string; children: ReactNode}) {
    const locale = await getRouteLocale();
    const localized = href === '/' ? `/${locale}` : `/${locale}${href}`;
    return <Suspense fallback={<NextLink href={localized} className={cn(headerNavLinkClass, className)}>{children}</NextLink>}>
        <HeaderNavLink href={localized} className={className}>{children}</HeaderNavLink>
    </Suspense>;
}

/** «Mis pedidos» solo con sesión (ECOMM-115). */
export async function SignedInOnly({children}: {children: ReactNode}) {
    return (await getActiveCustomer()) ? <>{children}</> : null;
}
