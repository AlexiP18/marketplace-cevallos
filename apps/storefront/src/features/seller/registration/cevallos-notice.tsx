'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useRouter } from '@/platform/i18n/navigation';

const SEEN_KEY = 'calzarte.seller-registration.cevallos-notice';

/**
 * ECOMM-134: el registro de talleres es privado, solo para fabricantes y locales del cantón Cevallos. Se avisa con un
 * bloque fijo arriba del formulario y, una vez por sesión del navegador, con un modal al entrar.
 */
export function CevallosNotice() {
    const t = useTranslations('SellerRegistration');
    const router = useRouter();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        try {
            if (sessionStorage.getItem(SEEN_KEY) !== '1') setOpen(true);
        } catch {
            setOpen(true);
        }
    }, []);

    function confirm() {
        try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* el aviso fijo sigue visible */ }
        setOpen(false);
    }

    return <>
        <Alert className="border-amber-500/50 bg-amber-500/10" data-cevallos-notice>
            <MapPin className="h-4 w-4" />
            <AlertTitle>{t('cevallosNoticeTitle')}</AlertTitle>
            <AlertDescription>{t('cevallosNoticeText')}</AlertDescription>
        </Alert>
        <Dialog open={open} onOpenChange={value => { if (!value) confirm(); }}>
            <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-lg">
                <header className="flex items-center gap-2 bg-primary px-5 py-4 text-primary-foreground">
                    <MapPin className="size-5 shrink-0" aria-hidden="true" />
                    <DialogTitle className="text-lg font-bold">{t('cevallosNoticeTitle')}</DialogTitle>
                </header>
                <DialogDescription className="px-5 py-5 text-sm leading-relaxed text-foreground">{t('cevallosNoticeText')}</DialogDescription>
                <footer className="flex flex-col-reverse gap-2 border-t bg-muted/40 px-5 py-4 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={() => router.push('/')}>{t('cevallosNoticeLeave')}</Button>
                    <Button type="button" onClick={confirm}>{t('cevallosNoticeConfirm')}</Button>
                </footer>
            </DialogContent>
        </Dialog>
    </>;
}
