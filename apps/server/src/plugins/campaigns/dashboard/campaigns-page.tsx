import { api, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardAlertDefinition, type DashboardRouteDefinition, useAuth, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { CalendarRange, Check, CircleDashed, Loader2, Megaphone, Pause, Pencil, Play, Trash2, Truck, X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { CAMPAIGN_LIMITS, ecuadorDay, validateCampaign, type CampaignInput, type CampaignStatus } from '../campaign-rules';

type Campaign = {
    id: string; name: string; percent: number | null; freeShippingMinimum: number | null; startsOn: string; endsOn: string; enabled: boolean;
    status: CampaignStatus; joined: boolean | null; decidedAt: string | null; joinedCount: number; pendingCount: number;
    workshops: Array<{ workshop: string; joined: boolean; decidedAt: string }>;
};

const FIELDS = 'id name percent freeShippingMinimum startsOn endsOn enabled status joined decidedAt joinedCount pendingCount workshops { workshop joined decidedAt }';
const listQuery = `query SeasonCampaigns { seasonCampaigns { ${FIELDS} } }`;
const createMutation = `mutation CreateSeasonCampaign($input: SeasonCampaignInput!) { createSeasonCampaign(input: $input) { id } }`;
const updateMutation = `mutation UpdateSeasonCampaign($id: ID!, $input: SeasonCampaignInput!) { updateSeasonCampaign(id: $id, input: $input) { id } }`;
const enabledMutation = `mutation SetSeasonCampaignEnabled($id: ID!, $enabled: Boolean!) { setSeasonCampaignEnabled(id: $id, enabled: $enabled) { id } }`;
const deleteMutation = `mutation DeleteSeasonCampaign($id: ID!) { deleteSeasonCampaign(id: $id) }`;
const decideMutation = `mutation DecideSeasonCampaign($id: ID!, $joined: Boolean!) { decideSeasonCampaign(id: $id, joined: $joined) { id } }`;

const field = 'mt-1 block h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm';
const errorText = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)).replace(/^GraphQL Request Error:\s*/i, '').split('\n')[0];
const day = (value: string) => new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
const dollars = (cents: number) => new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

const STATUS: Record<CampaignStatus, { label: string; variant: 'secondary' | 'outline' | 'destructive' | 'default' }> = {
    ACTIVE: { label: 'Vigente', variant: 'default' },
    SCHEDULED: { label: 'Programada', variant: 'secondary' },
    PAUSED: { label: 'Pausada', variant: 'outline' },
    ENDED: { label: 'Terminada', variant: 'outline' },
};

/** Qué ofrece la campaña, en una línea. */
function offer(campaign: Pick<Campaign, 'percent' | 'freeShippingMinimum'>) {
    const parts = [];
    if (campaign.percent != null) parts.push(`${campaign.percent} % de descuento`);
    if (campaign.freeShippingMinimum != null) parts.push(campaign.freeShippingMinimum ? `envío gratis desde ${dollars(campaign.freeShippingMinimum)} de compra` : 'envío gratis en toda compra');
    const text = parts.join(' y ');
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function CampaignForm({ editing, onDone }: { editing: Campaign | null; onDone: () => Promise<unknown> }) {
    const id = useId();
    const today = ecuadorDay(new Date());
    const [name, setName] = useState(editing?.name ?? '');
    const [percent, setPercent] = useState(editing?.percent != null ? String(editing.percent) : '');
    const [minimum, setMinimum] = useState(editing?.freeShippingMinimum != null ? String(editing.freeShippingMinimum / 100) : '');
    const [startsOn, setStartsOn] = useState(editing?.startsOn ?? today);
    const [endsOn, setEndsOn] = useState(editing?.endsOn ?? '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    // Con talleres sumados, solo el nombre y la fecha de fin cambian: es lo que aceptaron (ver `CampaignService.update`).
    const locked = Boolean(editing && editing.joinedCount > 0);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (busy) return;
        const minimumCents = minimum.trim() === '' ? null : Math.round(Number(minimum.replace(',', '.')) * 100);
        const input: CampaignInput = { name, percent: percent.trim() === '' ? null : Number(percent), freeShippingMinimum: minimumCents, startsOn, endsOn };
        if (minimumCents != null && !Number.isFinite(minimumCents)) { setError('El monto mínimo del envío gratis debe ser un valor en dólares, de 0 en adelante.'); return; }
        const checked = validateCampaign(input, editing ? undefined : new Date());
        if ('error' in checked) { setError(checked.error); return; }
        setBusy(true); setError('');
        try {
            if (editing) await api.mutate(updateMutation, { id: editing.id, input });
            else await api.mutate(createMutation, { input });
            showActionToast(editing ? `Campaña ${checked.value.name} guardada.` : `Campaña ${checked.value.name} creada. Los talleres ya pueden sumarse.`, 'success');
            if (!editing) { setName(''); setPercent(''); setMinimum(''); setEndsOn(''); setStartsOn(today); }
            await onDone();
        } catch (cause) { setError(errorText(cause)); }
        finally { setBusy(false); }
    }

    return <Card>
        <CardHeader>
            <CardTitle>{editing ? `Editar ${editing.name}` : 'Nueva campaña'}</CardTitle>
            <CardDescription>
                {locked
                    ? 'Ya hay talleres sumados: el descuento, el monto mínimo y la fecha de inicio quedan como los aceptaron. Puedes cambiar el nombre y la fecha de fin.'
                    : 'Cada taller decide si se suma. El descuento y el envío gratis solo aplican a los talleres sumados, y cada uno absorbe lo que descuenta en sus productos y su parte del envío.'}
            </CardDescription>
        </CardHeader>
        <CardContent>
            <form className="space-y-4" onSubmit={submit} noValidate aria-describedby={error ? `${id}-error` : undefined}>
                <label className="block text-sm">Nombre
                    <input className={field} value={name} maxLength={CAMPAIGN_LIMITS.nameMax} placeholder="Navidad 2026" onChange={event => setName(event.target.value)} />
                </label>
                <div className="grid items-start gap-3 sm:grid-cols-2">
                    <label className="block text-sm">Descuento automático (%)
                        <input type="number" inputMode="numeric" min={CAMPAIGN_LIMITS.percentMin} max={CAMPAIGN_LIMITS.percentMax} step={1} className={field} value={percent} placeholder="Sin descuento" disabled={locked} onChange={event => setPercent(event.target.value)} />
                        <span className="mt-1 block text-xs text-muted-foreground">Se aplica solo, sin código.</span>
                    </label>
                    <label className="block text-sm">Envío gratis desde (USD)
                        <input type="number" inputMode="decimal" min={0} step={0.01} className={field} value={minimum} placeholder="Sin envío gratis" disabled={locked} onChange={event => setMinimum(event.target.value)} />
                        <span className="mt-1 block text-xs text-muted-foreground">Sobre el total de productos del carrito.</span>
                    </label>
                </div>
                <div className="grid items-start gap-3 sm:grid-cols-2">
                    <label className="block text-sm">Desde<input type="date" className={field} value={startsOn} disabled={locked} onChange={event => setStartsOn(event.target.value)} /></label>
                    <label className="block text-sm">Hasta (incluido)<input type="date" className={field} value={endsOn} min={startsOn || today} onChange={event => setEndsOn(event.target.value)} /></label>
                </div>
                {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
                <div className="flex flex-wrap gap-2">
                    <Button type="submit" aria-busy={busy}>
                        {busy ? <Loader2 className="mr-1 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Megaphone className="mr-1 size-4" aria-hidden="true" />}
                        {busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear campaña'}
                    </Button>
                    {editing && <Button type="button" variant="outline" onClick={() => void onDone()}>Cancelar</Button>}
                </div>
            </form>
        </CardContent>
    </Card>;
}

function useRun(onChanged: () => Promise<unknown>) {
    const [busy, setBusy] = useState<string | null>(null);
    async function run(key: string, action: () => Promise<unknown>, success: string) {
        if (busy) return;
        setBusy(key);
        try { await action(); await onChanged(); showActionToast(success, 'success'); }
        catch (cause) { showActionToast(errorText(cause), 'error'); }
        finally { setBusy(null); }
    }
    return { busy, run };
}

function BusyIcon({ active, icon: Icon }: { active: boolean; icon: typeof Check }) {
    return active ? <Loader2 className="mr-1 size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Icon className="mr-1 size-4" aria-hidden="true" />;
}

function AdminCampaignCard({ campaign, onEdit, onChanged }: { campaign: Campaign; onEdit: () => void; onChanged: () => Promise<unknown> }) {
    const { busy, run } = useRun(onChanged);
    const [confirm, setConfirm] = useState(false);
    const state = STATUS[campaign.status];
    const ended = campaign.status === 'ENDED';
    return <li className="space-y-3 rounded-lg border p-4" data-campaign={campaign.name}>
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-semibold [overflow-wrap:anywhere]">{campaign.name}</span>
                    <Badge variant={state.variant}>{state.label}</Badge>
                </p>
                <p className="text-sm">{offer(campaign)}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarRange className="size-3.5 shrink-0" aria-hidden="true" />Del {day(campaign.startsOn)} al {day(campaign.endsOn)}</p>
            </div>
            {!ended && <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={onEdit}><Pencil className="mr-1 size-4" aria-hidden="true" />Editar</Button>
                <Button type="button" size="sm" variant="outline" aria-busy={busy === 'enabled'}
                        onClick={() => void run('enabled', () => api.mutate(enabledMutation, { id: campaign.id, enabled: !campaign.enabled }), campaign.enabled ? 'Campaña pausada: la tienda ya no aplica su descuento.' : 'Campaña reanudada.')}>
                    <BusyIcon active={busy === 'enabled'} icon={campaign.enabled ? Pause : Play} />{campaign.enabled ? 'Pausar' : 'Reanudar'}
                </Button>
                <Button type="button" size="sm" variant="destructive" onClick={() => setConfirm(true)}><Trash2 className="mr-1 size-4" aria-hidden="true" />Borrar</Button>
            </div>}
        </div>
        <div className="space-y-2 rounded-md bg-muted/40 p-3">
            <p className="text-sm font-medium">{campaign.joinedCount} {campaign.joinedCount === 1 ? 'taller sumado' : 'talleres sumados'} · {campaign.pendingCount} por decidir</p>
            {campaign.workshops.length > 0 && <ul className="flex flex-wrap gap-2" aria-label={`Talleres de ${campaign.name}`}>
                {campaign.workshops.map(item => <li key={item.workshop}>
                    <Badge variant={item.joined ? 'secondary' : 'outline'} className="gap-1">
                        {item.joined ? <Check className="size-3.5" aria-hidden="true" /> : <X className="size-3.5" aria-hidden="true" />}
                        {item.workshop}<span className="sr-only">{item.joined ? ': se sumó' : ': no participa'}</span>
                    </Badge>
                </li>)}
            </ul>}
            {!campaign.joinedCount && !ended && <p className="text-xs text-muted-foreground">Mientras ningún taller se sume, la tienda no muestra la campaña.</p>}
        </div>
        <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Borrar la campaña ${campaign.name}`} variant="destructive" busy={busy === 'delete'} confirmLabel="Borrar campaña"
            description="La tienda deja de aplicarla. Los pedidos que ya la usaron conservan su descuento."
            onConfirm={() => run('delete', () => api.mutate(deleteMutation, { id: campaign.id }), 'Campaña borrada.').then(() => setConfirm(false))} />
    </li>;
}

function WorkshopCampaignCard({ campaign, onChanged }: { campaign: Campaign; onChanged: () => Promise<unknown> }) {
    const { busy, run } = useRun(onChanged);
    const decision = campaign.joined === true ? { label: 'Te sumaste', icon: Check, variant: 'default' as const }
        : campaign.joined === false ? { label: 'No participas', icon: X, variant: 'outline' as const }
            : { label: 'Por decidir', icon: CircleDashed, variant: 'secondary' as const };
    const DecisionIcon = decision.icon;
    return <li className="space-y-3 rounded-lg border p-4" data-campaign={campaign.name}>
        <div className="space-y-1">
            <p className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-semibold [overflow-wrap:anywhere]">{campaign.name}</span>
                <Badge variant={decision.variant} className="gap-1"><DecisionIcon className="size-3.5" aria-hidden="true" />{decision.label}</Badge>
                {campaign.status === 'SCHEDULED' && <Badge variant="outline">Empieza el {day(campaign.startsOn)}</Badge>}
            </p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarRange className="size-3.5 shrink-0" aria-hidden="true" />Del {day(campaign.startsOn)} al {day(campaign.endsOn)}</p>
        </div>
        <ul className="space-y-1 text-sm">
            {campaign.percent != null && <li className="flex gap-2"><Megaphone className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />Tus productos se venden con {campaign.percent} % de descuento. Lo que te paga el cliente baja en ese porcentaje.</li>}
            {campaign.freeShippingMinimum != null && <li className="flex gap-2"><Truck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                {campaign.freeShippingMinimum ? `Si el carrito suma ${dollars(campaign.freeShippingMinimum)} o más` : 'En toda compra'}, el cliente no te paga tu parte del envío: la cubres tú.</li>}
        </ul>
        <div className="flex flex-wrap gap-2">
            {campaign.joined !== true && <Button type="button" aria-busy={busy === 'join'}
                    onClick={() => void run('join', () => api.mutate(decideMutation, { id: campaign.id, joined: true }), `Te sumaste a ${campaign.name}.`)}>
                <BusyIcon active={busy === 'join'} icon={Check} />Sumarme
            </Button>}
            {campaign.joined !== false && <Button type="button" variant="outline" aria-busy={busy === 'leave'}
                    onClick={() => void run('leave', () => api.mutate(decideMutation, { id: campaign.id, joined: false }), campaign.joined ? `Dejaste de participar en ${campaign.name}.` : `No participarás en ${campaign.name}.`)}>
                <BusyIcon active={busy === 'leave'} icon={X} />{campaign.joined ? 'Dejar de participar' : 'No participar'}
            </Button>}
        </div>
        {campaign.joined && <p className="text-xs text-muted-foreground">Los pedidos ya reservados conservan sus precios si dejas de participar.</p>}
    </li>;
}

function CampaignsPage() {
    const { activeChannel } = useChannel();
    const { channels } = useAuth();
    const superadmin = isSuperadmin(channels);
    const client = useQueryClient();
    const [editing, setEditing] = useState<Campaign | null>(null);
    const list = useQuery({
        queryKey: ['season-campaigns', activeChannel?.id],
        queryFn: async () => ((await api.query(listQuery)) as { seasonCampaigns: Campaign[] }).seasonCampaigns,
    });
    const refresh = () => client.invalidateQueries({ queryKey: ['season-campaigns'] });
    const campaigns = list.data ?? [];
    const done = async () => { setEditing(null); await refresh(); };
    return <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
        <header className="flex items-start gap-3">
            <Megaphone className="mt-1 size-6 text-muted-foreground" aria-hidden="true" />
            <div>
                <h1 className="text-2xl font-semibold">Campañas de temporada</h1>
                <p className="mt-1 text-sm text-muted-foreground">{superadmin
                    ? 'Descuentos y envío gratis por fechas para toda la tienda. Los talleres deciden si se suman.'
                    : 'Campañas de la tienda por fechas. Si te sumas, tus productos aparecen con el descuento y el aviso de la campaña.'}</p>
            </div>
        </header>
        {superadmin && <CampaignForm key={editing?.id ?? 'new'} editing={editing} onDone={done} />}
        <section className="space-y-3" aria-labelledby="campaigns-list">
            <h2 id="campaigns-list" className="text-lg font-semibold">{superadmin ? 'Campañas' : 'Campañas abiertas'}</h2>
            {list.isLoading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Cargando campañas…</p>
                : list.error ? <p role="alert" className="text-destructive">{errorText(list.error)}</p>
                    : !campaigns.length ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{superadmin
                        ? 'Aún no hay campañas. Crea la primera arriba, por ejemplo para Navidad o el regreso a clases.'
                        : 'No hay campañas abiertas. Cuando la tienda lance una, aparecerá aquí para que decidas si te sumas.'}</p>
                        : <ul className="space-y-3">{campaigns.map(campaign => superadmin
                            ? <AdminCampaignCard key={campaign.id} campaign={campaign} onChanged={refresh} onEdit={() => { setEditing(campaign); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
                            : <WorkshopCampaignCard key={campaign.id} campaign={campaign} onChanged={refresh} />)}</ul>}
        </section>
    </div>;
}

/** En el menú Multivendedor; se agrega con `navSections` (ECOMM-234). */
export const campaignsMenuItem = { id: 'season-campaigns', title: 'Campañas', url: '/campaigns', icon: Megaphone, requiresPermission: 'UpdateSeller' };

export const campaignsRoute: DashboardRouteDefinition = {
    path: '/campaigns',
    loader: () => ({ breadcrumb: 'Campañas' }),
    component: CampaignsPage,
};

type Pending = { name: string; count: number } | null;

/** Aviso al taller cuando hay campañas abiertas sin decidir. El superadministrador no lo ve. */
export const pendingCampaignAlert: DashboardAlertDefinition<Pending> = {
    id: 'season-campaign-pending',
    title: data => data && data.count > 1 ? `Hay ${data.count} campañas por decidir` : `Nueva campaña: ${data?.name ?? ''}`,
    description: 'Decide si te sumas en Multivendedor → Campañas. Si no decides, tus productos se venden sin el descuento de la campaña.',
    severity: 'info',
    check: async () => {
        try {
            const names = ((await api.query(`query PendingSeasonCampaigns { pendingSeasonCampaigns }`)) as { pendingSeasonCampaigns: string[] }).pendingSeasonCampaigns;
            return names.length ? { name: names[0], count: names.length } : null;
        } catch { return null; }
    },
    shouldShow: data => Boolean(data),
    recheckInterval: 600_000,
};
