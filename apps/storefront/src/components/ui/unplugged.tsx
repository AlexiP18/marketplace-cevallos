'use client';

import {CheckIcon, Loader2Icon, RefreshCwIcon} from 'lucide-react';
import {animate, m, useMotionValue, useTransform} from 'motion/react';
import {useEffect, useId, useRef, useState} from 'react';
import {Button} from '@/components/ui/button';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {cn} from '@/lib/utils';

export type UnpluggedStatus = 'offline' | 'connecting' | 'online';

export interface UnpluggedProps {
    status: UnpluggedStatus;
    onReconnect: () => void;
    labels: {
        title: string;
        description: string;
        onlineTitle: string;
        onlineDescription: string;
        action: string;
        connecting: string;
        connected: string;
        pill: Record<UnpluggedStatus, string>;
        image: {offline: string; online: string};
    };
    className?: string;
}

const W = 400;
const H = 170;
const CY = 80;
const FACE = 250;
const REACH = 72;
const poses = {
    offline: {x: 130, y: CY + 8, r: 9},
    connecting: {x: FACE - REACH - 14, y: CY + 2, r: 2},
    online: {x: FACE - REACH, y: CY, r: 0},
};
const DOT: Record<UnpluggedStatus, string> = {offline: 'bg-destructive', connecting: 'bg-warning', online: 'bg-success'};

function Plug({gradient}: {gradient: string}) {
    return <g>
        <g className="fill-neutral-300 stroke-black/20 dark:fill-neutral-400" strokeWidth={1}>
            <rect height={6} rx={2.5} width={24} x={REACH - 6} y={-13}/>
            <rect height={6} rx={2.5} width={24} x={REACH - 6} y={7}/>
        </g>
        <path className="fill-(--hue-deep)" d="M2 -7 L24 -15 V15 L2 7 Z"/>
        <rect fill={`url(#${gradient})`} height={42} rx={11} width={52} x={22} y={-21}/>
        <rect className="fill-black/12" height={34} rx={2.5} width={6} x={REACH - 6} y={-17}/>
        <rect className="fill-white/30" height={4} rx={2} width={30} x={30} y={-16}/>
        <g className="stroke-white/30" strokeLinecap="round" strokeWidth={2}>
            <path d="M36 -7 V9"/>
            <path d="M43 -7 V9"/>
            <path d="M50 -7 V9"/>
        </g>
    </g>;
}

/**
 * Sin conexión, del estilo «Unplugged» de devl.dev (ECOMM-229): el enchufe cuelga fuera del tomacorriente y vuelve a
 * entrar al recuperar la red. El estado lo decide quien lo usa. Sin el vaivén continuo del original; la chispa dura
 * 450 ms y con movimiento reducido no aparece.
 */
export function Unplugged({status, onReconnect, labels, className}: UnpluggedProps) {
    const uid = useId().replace(/:/g, '');
    const calm = useCalmMotion();
    const settled = useRef(false);
    const [clicks, setClicks] = useState(0);
    const px = useMotionValue(poses[status].x);
    const py = useMotionValue(poses[status].y);
    const rot = useMotionValue(poses[status].r);
    const cable = useTransform(() => {
        const a = (rot.get() * Math.PI) / 180;
        const x = px.get();
        const y = py.get();
        return `M-80 ${CY + 74} C 20 ${CY + 76} ${x - 50 * Math.cos(a)} ${y - 50 * Math.sin(a)} ${x} ${y}`;
    });

    useEffect(() => {
        const pose = poses[status];
        if (calm || !settled.current) {
            px.set(pose.x);
            py.set(pose.y);
            rot.set(pose.r);
            settled.current = true;
            return;
        }
        const spring = status === 'online'
            ? {type: 'spring' as const, stiffness: 520, damping: 34}
            : status === 'connecting'
                ? {type: 'spring' as const, stiffness: 160, damping: 22}
                : {type: 'spring' as const, stiffness: 140, damping: 11, mass: 0.9};
        const runs = [animate(px, pose.x, spring), animate(py, pose.y, spring), animate(rot, pose.r, spring)];
        if (status === 'online') setClicks(count => count + 1);
        return () => runs.forEach(run => run.stop());
    }, [status, calm, px, py, rot]);

    const online = status === 'online';
    return <div className={cn('relative w-full overflow-hidden rounded-2xl border bg-card p-4 text-card-foreground shadow-lg sm:p-5', '[--cable:var(--color-neutral-700)] dark:[--cable:var(--color-neutral-500)]', '[--hue-hi:var(--color-orange-300)] [--hue:var(--color-orange-500)] [--hue-deep:var(--color-orange-700)]', className)}>
        <div className="relative mx-auto mb-2 flex w-fit items-center gap-1.5 rounded-full border bg-popover py-1 pr-2.5 pl-2 text-xs">
            <span className="relative flex size-2">
                {status === 'connecting' && !calm && <span className="absolute inset-0 animate-ping rounded-full bg-warning opacity-60"/>}
                <span className={cn('relative size-2 rounded-full transition-colors duration-300', DOT[status])}/>
            </span>
            <span className="font-medium">{labels.pill[status]}</span>
        </div>
        <div role="img" aria-label={online ? labels.image.online : labels.image.offline} className="relative mx-auto aspect-[400/170] w-full max-w-[400px]">
            <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox={`0 0 ${W} ${H}`}>
                <defs>
                    <linearGradient id={`${uid}-plug`} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0" stopColor="var(--hue-hi)"/>
                        <stop offset="0.5" stopColor="var(--hue)"/>
                        <stop offset="1" stopColor="var(--hue-deep)"/>
                    </linearGradient>
                    <radialGradient id={`${uid}-glow`}>
                        <stop offset="0" stopColor="var(--color-emerald-400)" stopOpacity={0.7}/>
                        <stop offset="1" stopColor="var(--color-emerald-400)" stopOpacity={0}/>
                    </radialGradient>
                </defs>
                <path className="fill-none stroke-(--cable)" d={`M${FACE + 74} ${CY} C ${FACE + 104} ${CY} ${FACE + 108} ${CY + 60} ${FACE + 220} ${CY + 66}`} strokeLinecap="round" strokeWidth={9}/>
                <m.path className="fill-none stroke-(--cable)" d={cable} strokeLinecap="round" strokeWidth={9}/>
                <m.g style={{originX: '0px', originY: '0px', rotate: rot, transformBox: 'view-box', x: px, y: py}}>
                    <Plug gradient={`${uid}-plug`}/>
                </m.g>
                <m.g key={`socket-${clicks}`} animate={clicks > 0 && !calm ? {x: [0, 3, 0]} : {x: 0}} transition={{duration: 0.22, ease: 'easeOut', delay: 0.08}}>
                    <path className="fill-(--hue-deep)" d={`M${FACE + 52} ${CY - 15} L${FACE + 74} ${CY - 6} V${CY + 6} L${FACE + 52} ${CY + 15} Z`}/>
                    <rect className="fill-(--hue-deep)" height={48} rx={12} width={58} x={FACE - 2} y={CY - 24}/>
                    <rect className="fill-white/15" height={4} rx={2} width={34} x={FACE + 10} y={CY - 19}/>
                    <rect className="fill-black/20" height={40} rx={3} width={7} x={FACE - 3} y={CY - 20}/>
                    <g className="fill-black/55">
                        <rect height={8} rx={2} width={4} x={FACE - 2} y={CY - 14}/>
                        <rect height={8} rx={2} width={4} x={FACE - 2} y={CY + 6}/>
                    </g>
                    <rect className="fill-black/30" height={10} rx={5} width={22} x={FACE + 18} y={CY - 5}/>
                    <m.circle animate={{opacity: online ? 1 : 0, scale: online ? 1 : 0.6}} cx={FACE + 29} cy={CY} fill={`url(#${uid}-glow)`} initial={false} r={16} style={{originX: '50%', originY: '50%'}} transition={{duration: 0.35, ease: [0.23, 1, 0.32, 1]}}/>
                    <circle className={cn('transition-[fill] duration-300', online ? 'fill-emerald-400' : status === 'connecting' ? 'fill-amber-400' : 'fill-red-400')} cx={FACE + 29} cy={CY} r={3}/>
                </m.g>
                {status === 'offline' && !calm && <g transform={`translate(${FACE - 16} ${CY + 6})`}>
                    <m.g animate={{opacity: [0, 1, 0.2, 1, 0], scale: [0.5, 1.1, 0.8, 1, 0.6]}} style={{originX: '0px', originY: '0px'}} transition={{duration: 0.45, ease: 'easeOut', delay: 0.8}}>
                        <path className="fill-amber-400" d="M0 -11 L2.4 -2.4 L11 0 L2.4 2.4 L0 11 L-2.4 2.4 L-11 0 L-2.4 -2.4 Z"/>
                        <circle className="fill-white" r={1.6}/>
                    </m.g>
                </g>}
            </svg>
        </div>
        <div className="relative mt-3 grid text-center [&>*]:col-start-1 [&>*]:row-start-1">
            {[{key: 'offline', show: !online, title: labels.title, text: labels.description}, {key: 'online', show: online, title: labels.onlineTitle, text: labels.onlineDescription}].map(copy => <m.div
                key={copy.key}
                aria-hidden={!copy.show}
                initial={false}
                animate={{opacity: copy.show ? 1 : 0, y: copy.show || calm ? 0 : copy.key === 'online' ? 4 : -4}}
                transition={{duration: 0.22, ease: [0.23, 1, 0.32, 1]}}
            >
                <p className="text-balance text-sm font-semibold">{copy.title}</p>
                <p className="mx-auto mt-1 max-w-[36ch] text-pretty text-xs text-muted-foreground">{copy.text}</p>
            </m.div>)}
        </div>
        <div className="relative mt-4 flex justify-center">
            <Button
                type="button"
                variant="outline"
                aria-disabled={status !== 'offline' || undefined}
                aria-busy={status === 'connecting' || undefined}
                onClick={() => { if (status === 'offline') onReconnect(); }}
                className="min-w-36 transition-[transform] duration-150 ease-out active:scale-[0.97]"
            >
                {online ? <CheckIcon className="size-4 text-success" aria-hidden="true"/> : status === 'connecting' ? <Loader2Icon className="size-4 animate-spin" aria-hidden="true"/> : <RefreshCwIcon className="size-4" aria-hidden="true"/>}
                {online ? labels.connected : status === 'connecting' ? labels.connecting : labels.action}
            </Button>
        </div>
    </div>;
}
