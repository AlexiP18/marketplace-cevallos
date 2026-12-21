import 'server-only';
import {headers} from 'next/headers';
import {getLocale} from 'next-intl/server';
import {redirect} from '@/platform/i18n/navigation';
import type {EarlyError, EarlyErrorPage} from './early-errors';

const PAGES: Record<EarlyErrorPage, string> = {
    signIn: '/sign-in',
    forgotPassword: '/forgot-password',
    resetPassword: '/reset-password',
    register: '/register',
};

/**
 * ECOMM-245: un formulario enviado antes de que cargue React llega sin la cabecera `Next-Action`. Con
 * `cacheComponents`, Next.js responde a ese envío solo con las partes dinámicas de la página, y el navegador muestra
 * una página en blanco. En ese caso la acción vuelve a la página con una redirección (Post/Redirect/Get).
 */
export async function sentBeforeLoad(): Promise<boolean> {
    return !(await headers()).has('next-action');
}

/** Redirige a la página de acceso con estos parámetros. Nunca lleva lo que se escribió en el formulario. */
export async function backTo(page: EarlyErrorPage, params: Record<string, string | null | undefined>): Promise<void> {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) {
        if (value) query.set(name, value);
    }
    redirect({href: `${PAGES[page]}?${query}`, locale: await getLocale()});
}

/** El error de un formulario: con React cargado, el mensaje; antes de cargar, la página de nuevo con `?error=<código>`. */
export async function formError<P extends EarlyErrorPage>(page: P, code: EarlyError<P>, message: string, keep: Record<string, string | null | undefined> = {}): Promise<{error: string}> {
    if (await sentBeforeLoad()) await backTo(page, {...keep, error: code});
    return {error: message};
}
