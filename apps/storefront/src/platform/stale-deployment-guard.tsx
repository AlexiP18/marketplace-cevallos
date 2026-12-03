'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {RefreshCw} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {announceNewVersion, isStaleDeploymentError, NEW_VERSION_EVENT, reloadForNewVersion} from './stale-deployment';

/**
 * Red de seguridad (ECOMM-106): acciones de servidor de un build anterior que nadie capturó.
 * ECOMM-181: muestra el aviso en un modal. No se puede cerrar: hasta recargar, las acciones seguirían fallando.
 */
export function StaleDeploymentGuard() {
    const t = useTranslations('Errors');
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const onNewVersion = (event: Event) => {
            event.preventDefault();
            setOpen(true);
        };
        const onRejection = (event: PromiseRejectionEvent) => {
            if (isStaleDeploymentError(event.reason) && announceNewVersion()) event.preventDefault();
        };
        window.addEventListener(NEW_VERSION_EVENT, onNewVersion);
        window.addEventListener('unhandledrejection', onRejection);
        return () => {
            window.removeEventListener(NEW_VERSION_EVENT, onNewVersion);
            window.removeEventListener('unhandledrejection', onRejection);
        };
    }, []);
    return <Dialog open={open} disablePointerDismissal>
        <DialogContent role="alertdialog" showCloseButton={false} data-new-version>
            <DialogHeader>
                <DialogTitle className="text-base font-semibold">{t('newVersionTitle')}</DialogTitle>
                <DialogDescription>{t('newVersionBody')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
                <Button className="min-h-11" onClick={() => reloadForNewVersion()}><RefreshCw className="size-4" aria-hidden="true"/>{t('newVersionReload')}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}
