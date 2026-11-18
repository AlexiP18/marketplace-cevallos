'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {isStaleDeploymentError, reloadForNewVersion} from '@/platform/stale-deployment';

/**
 * Error de una página (ECOMM-106). Si viene de una acción de servidor de un build anterior, recarga para cargar la
 * versión nueva; si no, ofrece reintentar.
 */
export default function LocaleError({error, reset}: {error: Error & {digest?: string}; reset: () => void}) {
    const t = useTranslations('Errors');
    const [reloading, setReloading] = useState(false);
    useEffect(() => {
        if (isStaleDeploymentError(error)) setReloading(reloadForNewVersion());
        else console.error(error);
    }, [error]);
    return (
        <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-4 py-16 text-center">
            <h1 className="text-2xl font-semibold">{reloading ? t('newVersion') : t('pageError')}</h1>
            {!reloading && <Button onClick={() => reset()}>{t('retry')}</Button>}
        </div>
    );
}
