import {
    Button, DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
    DropdownMenuTrigger, toast, useAuth,
} from '@vendure/dashboard';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { BookOpen, Check, CircleHelp } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { GUIDED_TOUR_EVENT, requestTour, runTour } from '../../shared/dashboard/guided-tour';
import {
    EMPTY_PROGRESS, parseProgress, recordTourEnd, relativePath, tourForPath, tourProgressKey, tourToOffer, type TourProgress,
} from '../../shared/dashboard/guided-tour-model';
import { isSuperadmin } from './superadmin-scope';
import { WAREHOUSE_TOURS } from './warehouse-tours';
import { OPEN_WAREHOUSE_WELCOME } from './warehouse-welcome';

/** Espera antes de ofrecer el recorrido de una página: que cargue y que no compita con la guía de bienvenida. */
const OFFER_DELAY_MS = 1500;

function readProgress(userId: string): TourProgress {
    try { return parseProgress(localStorage.getItem(tourProgressKey(userId))); } catch { return { ...EMPTY_PROGRESS }; }
}

function writeProgress(userId: string, progress: TourProgress) {
    try { localStorage.setItem(tourProgressKey(userId), JSON.stringify(progress)); } catch { /* sin almacenamiento: se vuelve a ofrecer */ }
}

/** Ruta actual relativa a la base del dashboard. */
function useDashboardPath() {
    const router = useRouter();
    const pathname = useRouterState({ select: state => state.location.pathname });
    return relativePath(pathname, router.basepath);
}

/** Dashboard de un almacén (no el del superadministrador). */
function useWarehouseUser() {
    const { channels, user } = useAuth();
    const warehouse = !!channels?.length && !isSuperadmin(channels);
    return { warehouse, userId: user?.id ? String(user.id) : '' };
}

/**
 * ECOMM-196: recorridos guiados del almacén. Escucha los pedidos de recorrido (`requestTour`) y, la primera vez que
 * alguien del almacén entra a una página con recorrido, se lo ofrece con un aviso. Si lo cierra antes de terminar,
 * no se le vuelve a ofrecer solo; siempre puede abrirlo desde «Recorridos» en la barra superior.
 */
export function WarehouseGuidedTours({ children }: { children: ReactNode }) {
    const router = useRouter();
    const path = useDashboardPath();
    const { warehouse, userId } = useWarehouseUser();
    const pathRef = useRef(path);
    pathRef.current = path;
    const offered = useRef(new Set<string>());

    const start = useCallback((id: string) => {
        const tour = WAREHOUSE_TOURS.find(item => item.id === id);
        if (!tour || !userId) return;
        toast.dismiss(`guided-tour-offer:${id}`);
        void runTour(tour, {
            path: pathRef.current,
            navigate: to => router.navigate({ to: to as never }),
            onEnd: completed => writeProgress(userId, recordTourEnd(readProgress(userId), id, completed)),
        });
    }, [router, userId]);

    useEffect(() => {
        if (!warehouse) return;
        const listener = (event: Event) => { const id = (event as CustomEvent<{ id?: string }>).detail?.id; if (id) start(id); };
        window.addEventListener(GUIDED_TOUR_EVENT, listener);
        return () => window.removeEventListener(GUIDED_TOUR_EVENT, listener);
    }, [warehouse, start]);

    useEffect(() => {
        if (!warehouse || !userId) return;
        const tour = tourToOffer(WAREHOUSE_TOURS, path, readProgress(userId));
        if (!tour || offered.current.has(tour.id)) return;
        const timer = window.setTimeout(() => {
            // Con la guía de bienvenida o un recorrido abiertos, no se ofrece otro.
            if (document.querySelector('[data-warehouse-welcome], .driver-popover') || pathRef.current !== path) return;
            offered.current.add(tour.id);
            toast(`¿Te mostramos cómo funciona ${tour.title}?`, {
                id: `guided-tour-offer:${tour.id}`,
                description: 'Un recorrido corto por esta página, paso a paso.',
                duration: 15_000,
                action: { label: 'Ver recorrido', onClick: () => start(tour.id) },
                cancel: { label: 'Ahora no', onClick: () => writeProgress(userId, recordTourEnd(readProgress(userId), tour.id, false)) },
            });
        }, OFFER_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [warehouse, userId, path, start]);

    return <>{children}</>;
}

/** ECOMM-196: menú «Recorridos» de la barra superior; marca los recorridos ya hechos. */
export function WarehouseTourMenu() {
    const path = useDashboardPath();
    const { warehouse, userId } = useWarehouseUser();
    const [progress, setProgress] = useState<TourProgress>(EMPTY_PROGRESS);
    if (!warehouse) return null;
    const current = tourForPath(WAREHOUSE_TOURS, path);
    const others = WAREHOUSE_TOURS.filter(tour => tour !== current);
    const item = (id: string, title: string) => <DropdownMenuItem key={id} onClick={() => requestTour(id)} className="min-h-8 gap-2">
        <span className="min-w-0 flex-1">{title}</span>
        {progress.done.includes(id) && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="size-3.5" aria-hidden="true" />Visto</span>}
    </DropdownMenuItem>;
    return <DropdownMenu onOpenChange={open => { if (open && userId) setProgress(readProgress(userId)); }}>
        <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className="h-9 gap-1.5 px-2" data-tour="tour-menu" aria-label="Recorridos guiados" />}>
            <CircleHelp className="size-4" aria-hidden="true" /><span className="hidden sm:inline">Recorridos</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-64">
            {current && <DropdownMenuGroup>
                <DropdownMenuLabel>Esta página</DropdownMenuLabel>
                {item(current.id, current.title)}
            </DropdownMenuGroup>}
            {current && <DropdownMenuSeparator />}
            <DropdownMenuGroup>
                <DropdownMenuLabel>{current ? 'Otros recorridos' : 'Recorridos'}</DropdownMenuLabel>
                {others.map(tour => item(tour.id, tour.title))}
            </DropdownMenuGroup>
            {/* ECOMM-198: la guía de inicio sigue disponible cuando el botón de la barra ya no se muestra. */}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => window.dispatchEvent(new Event(OPEN_WAREHOUSE_WELCOME))} className="min-h-8 gap-2">
                <BookOpen className="size-4" aria-hidden="true" />Guía de inicio
            </DropdownMenuItem>
        </DropdownMenuContent>
    </DropdownMenu>;
}
