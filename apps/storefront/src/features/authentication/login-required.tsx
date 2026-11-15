'use client';

import {useCallback, useState} from 'react';
import {useTranslations} from 'next-intl';
import {LogIn, UserPlus, ShoppingBag} from 'lucide-react';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {buttonVariants} from '@/components/ui/button-variants';
import {Link, usePathname} from '@/platform/i18n/navigation';

/**
 * Aviso modal para comprar: solo los clientes registrados pueden agregar al carrito y pagar (ECOMM-69).
 * El servidor es la autoridad (las acciones devuelven `requiresLogin` y Vendure no admite compras de invitados);
 * este modal solo invita a iniciar sesión o registrarse y regresar a la misma página.
 */
export function useLoginRequired() {
    const [open, setOpen] = useState(false);
    const requireLogin = useCallback(() => setOpen(true), []);
    const dialog = <LoginRequiredDialog open={open} onOpenChange={setOpen}/>;
    return {requireLogin, dialog};
}

export function LoginRequiredDialog({open, onOpenChange}: {open: boolean; onOpenChange: (open: boolean) => void}) {
    const t = useTranslations('LoginRequired');
    // Ruta sin prefijo de idioma (el inicio de sesión vuelve a ella con el idioma activo) y su query actual.
    const pathname = usePathname();
    const search = open && typeof window !== 'undefined' ? window.location.search : '';
    const back = encodeURIComponent(`${pathname}${search}`);
    return <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
            <DialogHeader>
                <span className="mb-1 grid size-11 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true"><ShoppingBag className="size-5"/></span>
                <DialogTitle className="text-lg">{t('title')}</DialogTitle>
                <DialogDescription>{t('description')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
                <Link href={`/register?redirectTo=${back}`} className={buttonVariants({variant: 'outline'})} onClick={() => onOpenChange(false)}>
                    <UserPlus className="size-4" aria-hidden="true"/>{t('register')}
                </Link>
                <Link href={`/sign-in?redirectTo=${back}`} className={buttonVariants()} onClick={() => onOpenChange(false)}>
                    <LogIn className="size-4" aria-hidden="true"/>{t('signIn')}
                </Link>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
