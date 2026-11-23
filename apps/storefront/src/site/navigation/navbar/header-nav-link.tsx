'use client';

import NextLink from 'next/link';
import {usePathname} from 'next/navigation';
import type {ComponentProps} from 'react';
import {cn} from '@/lib/utils';
import {isActiveNavPath} from './active-path.mjs';
import {headerNavLinkClass} from './header-nav-styles';

/** Enlace de la barra de menús (ECOMM-115). `href` ya lleva el idioma (`/es/collection/hombre`). */


export function HeaderNavLink({href, className, ...rest}: ComponentProps<typeof NextLink> & {href: string}) {
    const active = isActiveNavPath(usePathname(), href);
    return <NextLink href={href} aria-current={active ? 'page' : undefined} className={cn(headerNavLinkClass, className)} {...rest}/>;
}
