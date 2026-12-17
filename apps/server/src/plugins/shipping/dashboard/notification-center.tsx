import { api, Button, Kbd, Popover, PopoverContent, PopoverTrigger, useAlerts, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { BellIcon, CheckCheckIcon, CheckIcon, SearchIcon, XIcon } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { showActionToast } from '../../shared/dashboard/action-toast';
import { BellQuiet } from '../../shared/dashboard/bell-quiet';
import { filterNotifications, groupNotifications, type PanelNotification, relativeTime } from './notification-groups';

/** ECOMM-144: los avisos se consultan cada 15 s. */
const LIVE_MS = 15_000;
const listQuery = `query NotificationCenter { shippingNotifications { id createdAt kind title body communityShipmentId orderId readAt } }`;
const unreadQuery = `query UnreadShippingNotifications { unreadShippingNotifications }`;
const markRead = `mutation MarkShippingNotificationsRead($ids: [ID!]) { markShippingNotificationsRead(ids: $ids) }`;
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
type Filter = 'unread' | 'all';

function Highlight({ text, query }: { text: string; query: string }) {
    const at = query ? text.toLowerCase().indexOf(query) : -1;
    if (at < 0) return <>{text}</>;
    return <>{text.slice(0, at)}<mark className="rounded-sm bg-amber-400/30 text-foreground">{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}

function isTyping(target: EventTarget | null) {
    return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

/**
 * ECOMM-230: campana del encabezado con un panel del estilo «Shortcut Sheet» de devl.dev: búsqueda, filtro «Sin leer /
 * Todas», avisos agrupados por tipo, marcar como leído y el atajo Alt + Mayús + N. Reemplaza la campana de Vendure y
 * conserva sus alertas (comprobantes por revisar, espacio de imágenes, Cloudinary) en el grupo «Alertas».
 */
export function NotificationCenter() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { alerts } = useAlerts();
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState<Filter>('unread');
    const [busy, setBusy] = useState<string | null>(null);
    const input = useRef<HTMLInputElement>(null);
    const titleId = useId();
    const unread = useQuery({
        queryKey: ['shipping-notifications', 'unread', activeChannel?.id],
        queryFn: async () => ((await api.query(unreadQuery)) as { unreadShippingNotifications: number }).unreadShippingNotifications,
        refetchInterval: LIVE_MS,
        retry: false,
    });
    const list = useQuery({
        queryKey: ['shipping-notifications', 'center', activeChannel?.id],
        queryFn: async () => ((await api.query(listQuery)) as { shippingNotifications: PanelNotification[] }).shippingNotifications,
        enabled: open,
        refetchInterval: open ? LIVE_MS : false,
        retry: false,
    });
    const systemAlerts = alerts.filter(alert => alert.active);
    const unreadCount = unread.data ?? 0;
    const total = unreadCount + systemAlerts.length;

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey || event.code !== 'KeyN') return;
            if (isTyping(event.target) && !open) return;
            event.preventDefault();
            setOpen(value => !value);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const changeOpen = (next: boolean) => {
        setOpen(next);
        if (next) setFilter(unreadCount > 0 ? 'unread' : 'all');
        else setSearch('');
    };

    const query = search.trim().toLowerCase();
    const notifications = list.data ?? [];
    const visible = useMemo(() => filterNotifications(notifications, query, filter === 'unread'), [notifications, query, filter]);
    const groups = useMemo(() => groupNotifications(visible), [visible]);
    const alertMatches = systemAlerts.filter(alert => {
        if (!query) return true;
        const def = alert.definition;
        const text = `${typeof def.title === 'string' ? def.title : def.title(alert.lastData)} ${typeof def.description === 'string' ? def.description : def.description?.(alert.lastData) ?? ''}`;
        return text.toLowerCase().includes(query);
    });
    const shown = visible.length + alertMatches.length;

    async function read(ids: string[] | null, key: string) {
        setBusy(key);
        try {
            await api.mutate(markRead, { ids });
            await client.invalidateQueries({ queryKey: ['shipping-notifications'] });
        } catch (cause) {
            showActionToast(reason(cause, 'No se pudieron actualizar las notificaciones.'), 'error');
        } finally {
            setBusy(null);
        }
    }

    const label = total === 0 ? 'Notificaciones, sin avisos nuevos'
        : `Notificaciones: ${unreadCount === 1 ? '1 sin leer' : `${unreadCount} sin leer`}${systemAlerts.length ? `, ${systemAlerts.length === 1 ? '1 alerta' : `${systemAlerts.length} alertas`}` : ''}`;

    return <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger render={<Button size="icon" variant="ghost" className="relative size-10" aria-label={label} aria-keyshortcuts="Alt+Shift+N" data-notification-center-trigger />}>
            <BellIcon aria-hidden="true" />
            {total > 0 && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold tabular-nums text-primary-foreground ring-2 ring-background">{total > 99 ? '99+' : total}</span>}
        </PopoverTrigger>
        <PopoverContent
            align="end"
            sideOffset={8}
            initialFocus={input}
            aria-labelledby={titleId}
            className="flex h-[min(36rem,calc(100dvh-5rem))] w-[min(26rem,calc(100vw-1rem))] flex-col gap-0 overflow-hidden rounded-xl border p-0 shadow-lg"
            data-notification-center
        >
            <h2 id={titleId} className="sr-only">Notificaciones</h2>
            <div className="flex items-center gap-2 border-b px-3 py-2">
                <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input
                    ref={input}
                    type="search"
                    aria-label="Buscar en las notificaciones"
                    placeholder="Buscar pedido, taller o aviso…"
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                <div role="radiogroup" aria-label="Mostrar" className="flex shrink-0 rounded-md bg-muted p-0.5">
                    {(['unread', 'all'] as const).map(value => <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={filter === value}
                        onClick={() => setFilter(value)}
                        className={`h-8 min-w-11 cursor-pointer rounded-[calc(var(--radius-md)-2px)] px-2 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring ${filter === value ? 'bg-background text-foreground shadow-sm ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'}`}
                    >{value === 'unread' ? `Sin leer${unreadCount ? ` · ${unreadCount}` : ''}` : 'Todas'}</button>)}
                </div>
                <button type="button" aria-label="Cerrar notificaciones" onClick={() => changeOpen(false)} className="-me-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                    <XIcon className="size-4" aria-hidden="true" />
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-1 pb-5 [mask-image:linear-gradient(to_bottom,black_calc(100%-20px),transparent)]" data-notification-list>
                {list.isLoading && <p className="px-1 py-6 text-center text-sm text-muted-foreground" aria-busy="true">Cargando avisos…</p>}
                {list.error && <p role="alert" className="mx-1 mt-2 rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs">{reason(list.error, 'No se pudieron cargar los avisos.')} Revisa tu conexión y vuelve a abrir el panel.</p>}
                {alertMatches.length > 0 && <section className="mt-2" aria-label="Alertas">
                    <h3 className="px-1 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Alertas</h3>
                    <ul className="grid gap-1">{alertMatches.map(alert => {
                        const def = alert.definition;
                        const severity = typeof def.severity === 'string' ? def.severity : def.severity(alert.lastData);
                        const title = typeof def.title === 'string' ? def.title : def.title(alert.lastData);
                        const description = typeof def.description === 'string' ? def.description : def.description?.(alert.lastData);
                        return <li key={def.id} className={`rounded-md border-l-4 bg-muted/40 px-2.5 py-2 text-sm ${severity === 'error' ? 'border-l-destructive' : severity === 'warning' ? 'border-l-amber-500' : 'border-l-primary'}`} data-alert={def.id}>
                            <p className="font-medium"><span className="sr-only">{severity === 'error' ? 'Error: ' : severity === 'warning' ? 'Advertencia: ' : 'Aviso: '}</span><Highlight text={title} query={query} /></p>
                            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
                            {def.actions?.length ? <div className="mt-2 flex flex-wrap gap-2" onClickCapture={event => { if ((event.target as HTMLElement).closest('a')) changeOpen(false); }}>
                                {def.actions.map((action, index) => action.component
                                    ? <action.component key={action.label ?? index} data={alert.lastData} dismiss={() => alert.dismiss()} />
                                    : <Button key={action.label} size="sm" variant="outline" onClick={() => void action.onClick?.({ data: alert.lastData, dismiss: () => alert.dismiss() })}>{action.label}</Button>)}
                            </div> : null}
                        </li>;
                    })}</ul>
                </section>}
                {groups.map(group => <section key={group.id} className="mt-3" aria-label={group.title}>
                    <h3 className="px-1 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{group.title} <span className="tabular-nums">· {group.items.length}</span></h3>
                    <ul className="grid gap-1">{group.items.map(item => <li key={item.id} className={`group/notice relative grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 rounded-md px-2 py-2 text-sm ${item.readAt ? '' : 'bg-primary/5'}`} data-notification={item.id} data-unread={!item.readAt || undefined}>
                        <div className="min-w-0">
                            <p className="flex items-start gap-1.5 font-medium">
                                {!item.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
                                <span className="min-w-0"><Highlight text={item.title} query={query} />{!item.readAt && <span className="sr-only"> (sin leer)</span>}</span>
                            </p>
                            {item.body && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground"><Highlight text={item.body} query={query} /></p>}
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                <time dateTime={item.createdAt} className="text-muted-foreground" title={new Date(item.createdAt).toLocaleString('es-EC')}>{relativeTime(item.createdAt)}</time>
                                {item.orderId && <Link to="/warehouse/dispatch" search={{ pedido: item.orderId } as never} className="inline-flex min-h-6 items-center font-medium text-primary underline-offset-2 hover:underline" onClick={() => { if (!item.readAt) void read([item.id], item.id); changeOpen(false); }}>Ver pedido</Link>}
                                {item.communityShipmentId && <Link to="/notifications" className="inline-flex min-h-6 items-center font-medium text-primary underline-offset-2 hover:underline" onClick={() => { if (!item.readAt) void read([item.id], item.id); changeOpen(false); }}>Ver envío</Link>}
                            </div>
                        </div>
                        {!item.readAt && <Button type="button" size="icon" variant="ghost" className="size-9" aria-label={`Marcar como leído: ${item.title}`} aria-busy={busy === item.id || undefined} onClick={() => { if (!busy) void read([item.id], item.id); }}>
                            <CheckIcon className="size-4" aria-hidden="true" />
                        </Button>}
                    </li>)}</ul>
                </section>)}
                {!list.isLoading && !list.error && shown === 0 && (query
                    ? <div className="flex h-full flex-col items-center justify-center gap-1 px-6 pb-6 text-center">
                        <p className="text-sm font-medium">Ningún aviso coincide con «{search.trim()}»</p>
                        <p className="text-xs text-muted-foreground">Busca un código de pedido, el nombre de un taller o una palabra como «comprobante».</p>
                    </div>
                    : <div className="flex h-full flex-col items-center justify-center gap-2 px-6 pb-4 text-center" data-notifications-empty>
                        <BellQuiet label="Campana dormida: no hay avisos" className="max-w-44" />
                        <p className="text-sm font-medium">{filter === 'unread' && notifications.length ? 'No tienes avisos sin leer' : 'Todo en calma'}</p>
                        <p className="max-w-[32ch] text-xs text-muted-foreground">Aquí llegan las compras nuevas, los comprobantes por revisar, los pagos confirmados y los envíos comunitarios.</p>
                        {filter === 'unread' && notifications.length > 0 && <Button type="button" size="sm" variant="outline" onClick={() => setFilter('all')}>Mostrar leídas</Button>}
                    </div>)}
            </div>
            <p aria-live="polite" className="sr-only">{query ? `${shown === 1 ? '1 aviso encontrado' : `${shown} avisos encontrados`}` : ''}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/40 px-3 py-2">
                <span className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex" aria-hidden="true">
                    <Kbd>Alt</Kbd><Kbd>Mayús</Kbd><Kbd>N</Kbd> abre y cierra
                </span>
                <div className="flex flex-wrap gap-2">
                    {unreadCount > 0 && <Button type="button" size="sm" variant="ghost" aria-busy={busy === 'all' || undefined} onClick={() => { if (!busy) void read(null, 'all'); }}>
                        <CheckCheckIcon className="size-4" aria-hidden="true" />Marcar todo como leído
                    </Button>}
                    <Button size="sm" variant="outline" render={<Link to="/notifications" onClick={() => changeOpen(false)} />}>Ver todas</Button>
                </div>
            </div>
        </PopoverContent>
    </Popover>;
}

