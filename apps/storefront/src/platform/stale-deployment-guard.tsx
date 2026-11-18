'use client';

import {useEffect} from 'react';
import {useTranslations} from 'next-intl';
import {isStaleDeploymentError, reloadForNewVersion} from './stale-deployment';

/** Red de seguridad (ECOMM-106): acciones de servidor de un build anterior que nadie capturó. */
export function StaleDeploymentGuard() {
    const t = useTranslations('Errors');
    useEffect(() => {
        const onRejection = (event: PromiseRejectionEvent) => {
            if (isStaleDeploymentError(event.reason) && reloadForNewVersion(t('newVersion'))) event.preventDefault();
        };
        window.addEventListener('unhandledrejection', onRejection);
        return () => window.removeEventListener('unhandledrejection', onRejection);
    }, [t]);
    return null;
}
