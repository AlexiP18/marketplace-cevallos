'use client';

import {AnimatePresence, m} from 'motion/react';
import {useTranslations} from 'next-intl';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Unplugged, type UnpluggedStatus} from '@/components/ui/unplugged';
import {useCalmMotion} from '@/lib/use-calm-motion';

/** Comprueba la red pidiendo una ruta pequeña de la propia tienda, sin caché. */
async function reachable(): Promise<boolean> {
    try {
        const response = await fetch(`/favicon.ico?online=${Date.now()}`, {method: 'HEAD', cache: 'no-store'});
        return response.ok || response.status < 500;
    } catch {
        return false;
    }
}

/**
 * ECOMM-229: aviso «Sin conexión» de toda la tienda. Aparece cuando el navegador pierde la red, prueba de nuevo al
 * pulsar «Reconectar» o cuando vuelve la red, y se retira solo 2,5 s después de reconectar. No bloquea la página: lo
 * que ya está cargado se sigue viendo.
 */
export function OfflineNotice() {
    const t = useTranslations('OfflineNotice');
    const calm = useCalmMotion();
    const [status, setStatus] = useState<UnpluggedStatus | null>(null);
    const hide = useRef<number | undefined>(undefined);
    const shown = useRef(false);
    useEffect(() => { shown.current = status !== null; }, [status]);

    const check = useCallback(async () => {
        setStatus('connecting');
        const [ok] = await Promise.all([reachable(), new Promise(resolve => window.setTimeout(resolve, 700))]);
        if (!ok) {
            setStatus('offline');
            return;
        }
        setStatus('online');
        window.clearTimeout(hide.current);
        hide.current = window.setTimeout(() => setStatus(null), 2500);
    }, []);

    useEffect(() => {
        const offline = () => { window.clearTimeout(hide.current); setStatus('offline'); };
        // Al volver la red se confirma con una petición real; si el aviso no estaba a la vista, no aparece.
        const online = () => { if (shown.current) void check(); };
        if (!navigator.onLine) offline();
        window.addEventListener('offline', offline);
        window.addEventListener('online', online);
        return () => {
            window.removeEventListener('offline', offline);
            window.removeEventListener('online', online);
            window.clearTimeout(hide.current);
        };
    }, [check]);

    return <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex justify-center sm:inset-x-auto sm:end-4 sm:bottom-4" data-offline-notice={status ?? undefined}>
        <AnimatePresence>
            {status && <m.div
                key="offline"
                className="pointer-events-auto w-full max-w-sm"
                initial={calm ? {opacity: 0} : {opacity: 0, y: 16}}
                animate={{opacity: 1, y: 0}}
                exit={calm ? {opacity: 0} : {opacity: 0, y: 16}}
                transition={{duration: 0.25, ease: [0.23, 1, 0.32, 1]}}
            >
                <Unplugged
                    status={status}
                    onReconnect={check}
                    labels={{
                        title: t('title'),
                        description: t('description'),
                        onlineTitle: t('onlineTitle'),
                        onlineDescription: t('onlineDescription'),
                        action: t('action'),
                        connecting: t('connecting'),
                        connected: t('connected'),
                        pill: {offline: t('pillOffline'), connecting: t('pillConnecting'), online: t('pillOnline')},
                        image: {offline: t('imageOffline'), online: t('imageOnline')},
                    }}
                />
            </m.div>}
        </AnimatePresence>
    </div>;
}
