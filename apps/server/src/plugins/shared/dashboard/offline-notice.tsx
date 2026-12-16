import { Button } from '@vendure/dashboard';
import { CheckIcon, Loader2Icon, RefreshCwIcon } from 'lucide-react';
import { type CSSProperties, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';

import './illustrations.css';

export type ConnectionStatus = 'offline' | 'connecting' | 'online';

const W = 400;
const H = 170;
const CY = 80;
const FACE = 250;
const REACH = 72;
const POSES: Record<ConnectionStatus, { x: number; y: number; r: number }> = {
    offline: { x: 130, y: CY + 8, r: 9 },
    connecting: { x: FACE - REACH - 14, y: CY + 2, r: 2 },
    online: { x: FACE - REACH, y: CY, r: 0 },
};
const PILL: Record<ConnectionStatus, { text: string; dot: string }> = {
    offline: { text: 'Sin conexión', dot: 'bg-red-500' },
    connecting: { text: 'Conectando…', dot: 'bg-amber-500' },
    online: { text: 'Conectado', dot: 'bg-emerald-500' },
};

function cablePath({ x, y, r }: { x: number; y: number; r: number }) {
    const a = (r * Math.PI) / 180;
    return `M-80 ${CY + 74} C 20 ${CY + 76} ${x - 50 * Math.cos(a)} ${y - 50 * Math.sin(a)} ${x} ${y}`;
}

/**
 * Enchufe del estilo «Unplugged» de devl.dev (ECOMM-230, la misma idea que la tienda en ECOMM-229): cuelga fuera del
 * tomacorriente sin conexión y vuelve a entrar al recuperarla. Sin el vaivén continuo del original.
 */
export function Unplugged({ status, onReconnect }: { status: ConnectionStatus; onReconnect: () => void }) {
    const uid = useId().replace(/:/g, '');
    const pose = POSES[status];
    const online = status === 'online';
    return <div className="relative w-full overflow-hidden rounded-2xl border bg-card p-4 text-card-foreground shadow-lg" data-unplugged={status}>
        <div className="mx-auto mb-2 flex w-fit items-center gap-1.5 rounded-full border bg-popover py-1 pr-2.5 pl-2 text-xs">
            <span className={`size-2 rounded-full transition-colors duration-300 ${PILL[status].dot}`} aria-hidden="true" />
            <span className="font-medium">{PILL[status].text}</span>
        </div>
        <div role="img" aria-label={online ? 'Enchufe conectado al tomacorriente' : 'Enchufe desconectado del tomacorriente'} className="relative mx-auto aspect-[400/170] w-full max-w-[400px]">
            <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${W} ${H}`}>
                <defs>
                    <linearGradient id={`${uid}-plug`} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0" stopColor="var(--color-orange-300, #fdba74)" />
                        <stop offset="0.5" stopColor="var(--color-orange-500, #f97316)" />
                        <stop offset="1" stopColor="var(--color-orange-700, #c2410c)" />
                    </linearGradient>
                </defs>
                <path className="fill-none stroke-neutral-700 dark:stroke-neutral-500" d={`M${FACE + 74} ${CY} C ${FACE + 104} ${CY} ${FACE + 108} ${CY + 60} ${FACE + 220} ${CY + 66}`} strokeLinecap="round" strokeWidth={9} />
                <path className="vq-plug-cable fill-none stroke-neutral-700 dark:stroke-neutral-500" d={cablePath(pose)} style={{ d: `path("${cablePath(pose)}")` } as CSSProperties} strokeLinecap="round" strokeWidth={9} />
                <g className="vq-plug-head" style={{ transform: `translate(${pose.x}px, ${pose.y}px) rotate(${pose.r}deg)` }}>
                    <g className="fill-neutral-300 stroke-black/20 dark:fill-neutral-400" strokeWidth={1}>
                        <rect height={6} rx={2.5} width={24} x={REACH - 6} y={-13} />
                        <rect height={6} rx={2.5} width={24} x={REACH - 6} y={7} />
                    </g>
                    <path className="fill-orange-700" d="M2 -7 L24 -15 V15 L2 7 Z" />
                    <rect fill={`url(#${uid}-plug)`} height={42} rx={11} width={52} x={22} y={-21} />
                    <rect className="fill-black/10" height={34} rx={2.5} width={6} x={REACH - 6} y={-17} />
                    <rect className="fill-white/30" height={4} rx={2} width={30} x={30} y={-16} />
                </g>
                <g>
                    <path className="fill-orange-700" d={`M${FACE + 52} ${CY - 15} L${FACE + 74} ${CY - 6} V${CY + 6} L${FACE + 52} ${CY + 15} Z`} />
                    <rect className="fill-orange-700" height={48} rx={12} width={58} x={FACE - 2} y={CY - 24} />
                    <rect className="fill-white/15" height={4} rx={2} width={34} x={FACE + 10} y={CY - 19} />
                    <g className="fill-black/55">
                        <rect height={8} rx={2} width={4} x={FACE - 2} y={CY - 14} />
                        <rect height={8} rx={2} width={4} x={FACE - 2} y={CY + 6} />
                    </g>
                    <rect className="fill-black/30" height={10} rx={5} width={22} x={FACE + 18} y={CY - 5} />
                    <circle className={`transition-[fill] duration-300 ${online ? 'fill-emerald-400' : status === 'connecting' ? 'fill-amber-400' : 'fill-red-400'}`} cx={FACE + 29} cy={CY} r={3} />
                </g>
                {status === 'offline' && <path className="vq-spark fill-amber-400" transform={`translate(${FACE - 16} ${CY + 6})`} d="M0 -11 L2.4 -2.4 L11 0 L2.4 2.4 L0 11 L-2.4 2.4 L-11 0 L-2.4 -2.4 Z" />}
            </svg>
        </div>
        <div className="mt-3 text-center">
            <p className="text-sm font-semibold">{online ? 'Conexión recuperada' : 'Sin conexión a internet'}</p>
            <p className="mx-auto mt-1 max-w-[36ch] text-xs text-muted-foreground">{online
                ? 'Los datos vuelven a actualizarse solos.'
                : 'Lo que ya cargaste sigue a la vista. Los cambios que guardes ahora no llegarán al servidor hasta reconectar.'}</p>
        </div>
        <div className="mt-4 flex justify-center">
            <Button
                type="button"
                variant="outline"
                aria-disabled={status !== 'offline' || undefined}
                aria-busy={status === 'connecting' || undefined}
                onClick={() => { if (status === 'offline') onReconnect(); }}
                className="min-h-11 min-w-36"
            >
                {online ? <CheckIcon className="size-4 text-emerald-600" aria-hidden="true" /> : status === 'connecting' ? <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RefreshCwIcon className="size-4" aria-hidden="true" />}
                {online ? 'Conectado' : status === 'connecting' ? 'Conectando…' : 'Reconectar'}
            </Button>
        </div>
    </div>;
}

/** Prueba la red con una petición pequeña al propio servidor, sin caché; cualquier respuesta cuenta como conexión. */
async function reachable(): Promise<boolean> {
    try {
        const response = await fetch(`${window.location.origin}/health?online=${Date.now()}`, { cache: 'no-store' });
        return response.status < 500;
    } catch {
        return false;
    }
}

/**
 * ECOMM-230: aviso «Sin conexión a internet» de todo el dashboard. Aparece cuando el navegador pierde la red, prueba de
 * nuevo al pulsar «Reconectar» o cuando vuelve la red, y se retira solo 2,5 s después de reconectar. No tapa la
 * página: lo que ya está cargado se sigue viendo. Como proveedor de `layout`, envuelve y muestra el dashboard.
 */
export function DashboardOfflineNotice({ children }: { children?: ReactNode }) {
    const [status, setStatus] = useState<ConnectionStatus | null>(null);
    const hide = useRef<number | undefined>(undefined);
    const shown = useRef(false);
    useEffect(() => { shown.current = status !== null; }, [status]);

    const check = useCallback(async () => {
        setStatus('connecting');
        const [ok] = await Promise.all([reachable(), new Promise(resolve => window.setTimeout(resolve, 700))]);
        if (!ok) { setStatus('offline'); return; }
        setStatus('online');
        window.clearTimeout(hide.current);
        hide.current = window.setTimeout(() => setStatus(null), 2500);
    }, []);

    useEffect(() => {
        const offline = () => { window.clearTimeout(hide.current); setStatus('offline'); };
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

    return <>{children}<div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex justify-center sm:inset-x-auto sm:right-4 sm:bottom-4" data-dashboard-offline={status ?? undefined}>
        {status && <div className="pointer-events-auto w-full max-w-sm animate-in fade-in-0 slide-in-from-bottom-4 duration-200 motion-reduce:slide-in-from-bottom-0">
            <Unplugged status={status} onReconnect={check} />
        </div>}
    </div></>;
}
