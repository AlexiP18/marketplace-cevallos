import { Button } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { CheckIcon, CirclePauseIcon, CloudIcon, GaugeIcon, HardDriveIcon } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

import { gigabytes, storageState, type StorageNumbers } from './storage-state';

/**
 * ECOMM-230: consumo del espacio de imágenes del sistema, del estilo «Limit Reached» de devl.dev, en la columna
 * derecha de Multivendedor → Imágenes. Usa el uso y el cupo reales; el aviso empieza en el 80 % (ECOMM-105) y, al
 * llenarse sin Cloudinary, se detiene solo la subida de imágenes nuevas al sistema.
 */
export function StorageMeter({ status, onConnect }: { status: StorageNumbers & { available: boolean }; onConnect: () => void }) {
    const titleId = useId();
    const state = storageState(status);
    const [grown, setGrown] = useState(false);
    useEffect(() => { const frame = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(frame); }, []);
    const used = gigabytes(status.storageUsedBytes);
    const quota = gigabytes(status.storageQuotaBytes);
    const free = gigabytes(Math.max(0, status.storageQuotaBytes - status.storageUsedBytes));
    const tone = state.level === 'full' ? 'bg-destructive' : state.level === 'low' ? 'bg-amber-500' : 'bg-primary';
    const title = status.connected
        ? `Usas ${used} de ${quota} del sistema`
        : state.level === 'full' ? 'Usaste todo tu espacio de imágenes'
            : state.level === 'low' ? `Te queda poco espacio: ${free} libres`
                : `Te quedan ${free} de ${quota}`;
    const description = status.connected
        ? 'Las fotos de productos van a tu Cloudinary. En el sistema quedan el logo, los QR de cobro, el fondo de tu tienda y las fotos de tu personal.'
        : state.level === 'full' ? 'La subida de imágenes nuevas al sistema está en pausa. Todo lo demás sigue funcionando.'
            : state.level === 'low' ? 'Conecta tu cuenta de Cloudinary antes de llenarlo: las fotos de tus productos se guardarán ahí y liberarán este espacio.'
                : 'Espacio del servidor del marketplace para las fotos de tus productos.';
    const Icon = status.connected ? CloudIcon : state.level === 'ok' ? HardDriveIcon : GaugeIcon;

    return <section aria-labelledby={titleId} className="@container overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-sm lg:sticky lg:top-4" data-storage-meter={state.level}>
        <div className="grid gap-5 p-5">
            <div className="flex items-start gap-3">
                <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center rounded-xl border [&_svg]:size-5 ${state.level === 'full' && !status.connected ? 'text-destructive' : state.level === 'low' && !status.connected ? 'text-amber-600 dark:text-amber-400' : 'text-primary'}`}>
                    <Icon />
                </span>
                <div className="grid min-w-0 gap-1">
                    <h2 id={titleId} aria-live="polite" className="text-base font-semibold text-balance tabular-nums">{title}</h2>
                    <p className="text-sm text-pretty text-muted-foreground">{description}</p>
                </div>
            </div>
            <div className="grid gap-2">
                <div className="flex items-baseline justify-between gap-3 text-sm tabular-nums">
                    <span className="font-medium">{used} <span className="font-normal text-muted-foreground">de {quota}</span></span>
                    <span className={`font-medium ${state.level === 'ok' ? 'text-muted-foreground' : state.level === 'low' ? 'text-amber-700 dark:text-amber-300' : 'text-destructive'}`}>{state.percent} %</span>
                </div>
                <div
                    role="meter"
                    aria-label="Espacio de imágenes del sistema"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={state.percent}
                    aria-valuetext={`${state.percent} %: ${used} de ${quota}`}
                    className="relative h-2.5 overflow-hidden rounded-full bg-muted"
                >
                    <div className={`h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none ${tone}`} style={{ transform: `scaleX(${grown ? state.ratio : 0})` }} />
                    <span aria-hidden="true" className="absolute inset-y-0 left-[80%] w-0.5 bg-background" />
                </div>
                <p className="text-xs text-muted-foreground">El aviso empieza en el 80 %. Cuenta el tamaño de los originales; las fotos que pasan a tu Cloudinary dejan de ocupar este espacio.</p>
            </div>
            <div className="grid gap-4 @sm:grid-cols-2">
                <FeatureList title="Sigue funcionando" on items={['Ver y vender tus productos', 'Editar textos, precios y stock', ...(status.connected ? ['Subir fotos de productos a tu Cloudinary'] : [])]} />
                <FeatureList title={state.uploadsPaused ? 'En pausa' : 'Disponible'} on={!state.uploadsPaused} items={['Subir imágenes nuevas al sistema']} />
            </div>
        </div>
        <div className="flex min-h-15 flex-wrap items-center gap-2 border-t bg-muted/40 px-5 py-3">
            {status.connected
                ? <p className="flex items-center gap-2 text-sm"><span className="flex size-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"><CheckIcon className="size-3" aria-hidden="true" /></span>Cloudinary conectado: las fotos de productos no ocupan este espacio.</p>
                : <div className="flex w-full flex-wrap gap-2 @max-sm:*:w-full">
                    {state.level !== 'ok' && status.available && <Button type="button" onClick={onConnect}><CloudIcon className="size-4" aria-hidden="true" />Conectar Cloudinary</Button>}
                    <Button variant="outline" render={<Link to="/assets" />}>{state.level === 'ok' ? 'Ver mis imágenes' : 'Liberar espacio'}</Button>
                </div>}
        </div>
    </section>;
}

function FeatureList({ title, items, on }: { title: string; items: string[]; on: boolean }) {
    return <div className="grid content-start gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
        <ul className="grid gap-1.5">{items.map(item => <li key={item} className={`flex items-center gap-2 text-sm ${on ? 'text-foreground' : 'text-muted-foreground'}`}>
            {on ? <CheckIcon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> : <CirclePauseIcon className="size-4 shrink-0" aria-hidden="true" />}
            {item}{!on && <span className="sr-only"> (en pausa)</span>}
        </li>)}</ul>
    </div>;
}
