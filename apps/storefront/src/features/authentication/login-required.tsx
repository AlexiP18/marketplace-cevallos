'use client';

import {useCallback, useState} from 'react';
import {useTranslations} from 'next-intl';
import {LogIn, UserPlus, ShoppingBag, MessageCircle} from 'lucide-react';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {buttonVariants} from '@/components/ui/button-variants';
import {Link, usePathname} from '@/platform/i18n/navigation';

/** Para qué se pide la sesión: comprar al detal o cotizar al por mayor por WhatsApp (ECOMM-99). */
export type LoginPurpose = 'buy' | 'quote';

/**
 * Aviso modal para comprar o cotizar: solo los clientes registrados pueden agregar al carrito y pagar (ECOMM-69) o
 * cotizar en Mayorista B2B (ECOMM-93).
 * El servidor es la autoridad (las acciones devuelven `requiresLogin` y Vendure no admite compras de invitados);
 * este modal solo invita a iniciar sesión o registrarse y regresar a la misma página.
 */
export function useLoginRequired(purpose: LoginPurpose = 'buy') {
    const [open, setOpen] = useState(false);
    const requireLogin = useCallback(() => setOpen(true), []);
    const dialog = <LoginRequiredDialog open={open} onOpenChange={setOpen} purpose={purpose}/>;
    return {requireLogin, dialog};
}

export function LoginRequiredDialog({open, onOpenChange, purpose = 'buy'}: {open: boolean; onOpenChange: (open: boolean) => void; purpose?: LoginPurpose}) {
    const t = useTranslations('LoginRequired');
    // Ruta sin prefijo de idioma (el inicio de sesión vuelve a ella con el idioma activo) y su query actual.
    const pathname = usePathname();
    const search = open && typeof window !== 'undefined' ? window.location.search : '';
    const back = encodeURIComponent(`${pathname}${search}`);
    return <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
            <DialogHeader>
                <span className="mb-1 grid size-11 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true">{purpose === 'quote' ? <MessageCircle className="size-5"/> : <ShoppingBag className="size-5"/>}</span>
                <DialogTitle className="text-lg">{t(purpose === 'quote' ? 'quoteTitle' : 'title')}</DialogTitle>
                <DialogDescription>{t(purpose === 'quote' ? 'quoteDescription' : 'description')}</DialogDescription>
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
