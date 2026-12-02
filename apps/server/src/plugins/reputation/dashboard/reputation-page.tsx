import { api, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, Tabs, TabsContent, TabsList, TabsTrigger, useAuth, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { ChevronDown, ChevronUp, RotateCcw, Search, ShieldAlert, ShieldCheck, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { MAX_STRIKES } from '../reputation-rules';
import {
    annulMutation, categoriesQuery, customersQuery, dateTime, errorText, issueCustomerStrikeMutation, issueSellerStrikeMutation, myWorkshopQuery,
    orderPreviewQuery, restoreCustomerMutation, restoreSellerMutation, sellersQuery, strikesQuery,
    type Category, type CustomerReputation, type OrderPreview, type SellerReputation, type Strike,
} from './reputation-api';
import { StrikeDialog, StrikeList, StrikeMeter, TextDialog } from './reputation-parts';
import { CasesTab } from './reputation-cases';

const field = 'h-9 w-full rounded-md border bg-background px-3 text-sm';
const initialWorkshop = () => { try { return new URLSearchParams(window.location.search).get('taller') ?? ''; } catch { return ''; } };

function useCategories(target: 'SELLER' | 'CUSTOMER') {
    return useQuery({
        queryKey: ['reputation-categories', target],
        queryFn: async () => ((await api.query(categoriesQuery, { target })) as { reputationCategories: Category[] }).reputationCategories,
        staleTime: Infinity,
    }).data ?? [];
}

function useStrikes(target: 'SELLER' | 'CUSTOMER', filter: { sellerProfileId?: string; customerId?: string }, enabled = true) {
    const { activeChannel } = useChannel();
    return useQuery({
        queryKey: ['reputation-strikes', activeChannel?.id, target, filter.sellerProfileId ?? '', filter.customerId ?? ''],
        queryFn: async () => ((await api.query(strikesQuery, { target, ...filter })) as { reputationStrikes: Strike[] }).reputationStrikes,
        enabled,
    });
}

/** Ejecuta una mutación, avisa con un mensaje flotante y recarga la reputación. */
function useReputationAction() {
    const client = useQueryClient();
    const [busy, setBusy] = useState(false);
    async function run(action: () => Promise<unknown>, success: string) {
        setBusy(true);
        try {
            await action();
            await Promise.all(['reputation-strikes', 'seller-reputations', 'customer-reputations', 'my-workshop-reputation', 'reputation-order'].map(key => client.invalidateQueries({ queryKey: [key] })));
            showActionToast(success, 'success');
            return true;
        } catch (cause) {
            showActionToast(errorText(cause, 'No se pudo guardar.'), 'error');
            return false;
        } finally { setBusy(false); }
    }
    return { busy, run };
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
    return <label className="relative block min-w-56 flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
        <input type="search" className={`${field} pl-8`} value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} />
    </label>;
}

const SELLER_STATUS: Record<string, string> = { ACTIVE: 'Activo', SUSPENDED: 'Suspendido', BLOCKED: 'Bloqueado', REJECTED: 'Rechazado', PENDING_APPROVAL: 'Pendiente' };

// ---------- GAD Cevallos: talleres ----------

function SellerRow({ seller, open, onToggle }: { seller: SellerReputation; open: boolean; onToggle: () => void }) {
    const categories = useCategories('SELLER');
    const strikes = useStrikes('SELLER', { sellerProfileId: seller.sellerProfileId }, open);
    const { busy, run } = useReputationAction();
    const [dialog, setDialog] = useState<'strike' | 'restore' | null>(null);
    const [annul, setAnnul] = useState<Strike | null>(null);
    const last = seller.active === MAX_STRIKES - 1;
    return <li className={`rounded-lg border ${seller.blocked ? 'border-destructive/60' : ''}`} data-seller-reputation={seller.sellerProfileId}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">{seller.workshopName}
                    <Badge variant={seller.blocked ? 'destructive' : seller.status === 'ACTIVE' ? 'secondary' : 'outline'}>{SELLER_STATUS[seller.status] ?? seller.status}</Badge>
                </p>
                <StrikeMeter active={seller.active} max={seller.max} blocked={seller.blocked} />
                <p className="text-xs text-muted-foreground">{seller.total ? `${seller.total} en el historial · último ${dateTime(seller.lastStrikeAt)}` : 'Sin strikes'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
                {seller.blocked
                    ? <Button type="button" size="sm" disabled={busy} onClick={() => setDialog('restore')}><RotateCcw className="mr-1 size-4" aria-hidden="true" />Restituir acceso</Button>
                    : <Button type="button" size="sm" variant="outline" className="text-destructive" disabled={busy || seller.status !== 'ACTIVE' && seller.status !== 'SUSPENDED'} onClick={() => setDialog('strike')}><ShieldAlert className="mr-1 size-4" aria-hidden="true" />Registrar strike</Button>}
                <Button type="button" size="sm" variant="ghost" aria-expanded={open} onClick={onToggle}>{open ? <ChevronUp className="mr-1 size-4" aria-hidden="true" /> : <ChevronDown className="mr-1 size-4" aria-hidden="true" />}Historial</Button>
            </div>
        </div>
        {open && <div className="border-t p-3">
            {strikes.isLoading ? <p className="text-sm">Cargando…</p> : strikes.error ? <p role="alert" className="text-sm text-destructive">{errorText(strikes.error, 'No se pudo cargar el historial.')}</p>
                : <StrikeList strikes={strikes.data ?? []} empty="Este taller no tiene strikes." onAnnul={seller.blocked ? undefined : setAnnul} />}
        </div>}
        <StrikeDialog open={dialog === 'strike'} busy={busy} categories={categories} withOrderCode
            title={`Registrar strike a ${seller.workshopName}`}
            description={`El taller ve el strike en su panel. Con ${MAX_STRIKES} strikes pierde el acceso y solo el GAD Cevallos puede restituirlo.`}
            warning={last ? `Es el tercer strike: ${seller.workshopName} quedará bloqueado, se cerrarán sus sesiones y su tienda dejará de mostrarse.` : null}
            onClose={() => setDialog(null)}
            onConfirm={input => void run(() => api.mutate(issueSellerStrikeMutation, { input: { sellerProfileId: seller.sellerProfileId, ...input } }), last ? `${seller.workshopName} quedó bloqueado por ${MAX_STRIKES} strikes.` : 'Strike registrado.').then(done => done && setDialog(null))} />
        <TextDialog open={dialog === 'restore'} busy={busy} title={`Restituir el acceso de ${seller.workshopName}`}
            description="Sus strikes quedan resueltos (siguen en el historial) y el taller vuelve a estar activo. Recibe un correo."
            label="Decisión del GAD Cevallos *" placeholder="Ej.: el taller se acercó el 29/11, devolvió el dinero al comprador y se comprometió a…" confirmLabel="Restituir acceso"
            onClose={() => setDialog(null)}
            onConfirm={note => void run(() => api.mutate(restoreSellerMutation, { sellerProfileId: seller.sellerProfileId, note }), `${seller.workshopName} recuperó el acceso.`).then(done => done && setDialog(null))} />
        <TextDialog open={!!annul} busy={busy} title="Anular strike" description="El strike deja de contar y queda en el historial como anulado, con este motivo."
            label="Por qué se anula *" placeholder="Ej.: el reclamo era de otro taller." confirmLabel="Anular strike"
            onClose={() => setAnnul(null)}
            onConfirm={reason => annul && void run(() => api.mutate(annulMutation, { id: annul.id, reason }), 'Strike anulado.').then(done => done && setAnnul(null))} />
    </li>;
}

function SellersTab() {
    const [search, setSearch] = useState('');
    const [onlyWithStrikes, setOnlyWithStrikes] = useState(false);
    const [open, setOpen] = useState(initialWorkshop);
    const list = useQuery({
        queryKey: ['seller-reputations', search.trim(), onlyWithStrikes],
        queryFn: async () => ((await api.query(sellersQuery, { search: search.trim() || null, onlyWithStrikes })) as { sellerReputations: SellerReputation[] }).sellerReputations,
    });
    const items = list.data ?? [];
    return <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
            <SearchBox value={search} onChange={setSearch} placeholder="Buscar taller por nombre" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyWithStrikes} onChange={event => setOnlyWithStrikes(event.target.checked)} />Solo con strikes</label>
        </div>
        {list.isLoading ? <p>Cargando…</p> : list.error ? <p role="alert" className="text-destructive">{errorText(list.error, 'No se pudo cargar la reputación.')}</p>
            : !items.length ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No hay talleres con estos filtros.</p>
                : <ul className="space-y-2">{items.map(seller => <SellerRow key={seller.sellerProfileId} seller={seller} open={open === seller.sellerProfileId} onToggle={() => setOpen(current => current === seller.sellerProfileId ? '' : seller.sellerProfileId)} />)}</ul>}
    </div>;
}

// ---------- GAD Cevallos: clientes ----------

function CustomerRow({ customer, open, onToggle }: { customer: CustomerReputation; open: boolean; onToggle: () => void }) {
    const strikes = useStrikes('CUSTOMER', { customerId: customer.customerId }, open);
    const { busy, run } = useReputationAction();
    const [restoring, setRestoring] = useState(false);
    const [annul, setAnnul] = useState<Strike | null>(null);
    return <li className={`rounded-lg border ${customer.blocked ? 'border-destructive/60' : ''}`} data-customer-reputation={customer.customerId}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-medium"><UserRound className="size-4 text-muted-foreground" aria-hidden="true" />{customer.name}
                    {customer.blocked && <Badge variant="destructive">{customer.suspended ? 'Cuenta suspendida' : 'Cuenta bloqueada'}</Badge>}
                </p>
                <p className="break-all text-xs text-muted-foreground">{customer.email}</p>
                <StrikeMeter active={customer.active} max={customer.max} blocked={customer.blocked} />
                <p className="text-xs text-muted-foreground">{customer.workshops === 1 ? 'De 1 taller' : `De ${customer.workshops} talleres`} · último {dateTime(customer.lastStrikeAt)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
                {customer.blocked && <Button type="button" size="sm" disabled={busy} onClick={() => setRestoring(true)}><RotateCcw className="mr-1 size-4" aria-hidden="true" />Restituir acceso</Button>}
                <Button type="button" size="sm" variant="ghost" aria-expanded={open} onClick={onToggle}>{open ? <ChevronUp className="mr-1 size-4" aria-hidden="true" /> : <ChevronDown className="mr-1 size-4" aria-hidden="true" />}Historial</Button>
            </div>
        </div>
        {open && <div className="border-t p-3">
            {strikes.isLoading ? <p className="text-sm">Cargando…</p> : <StrikeList strikes={strikes.data ?? []} empty="Sin strikes." showWorkshop onAnnul={customer.blocked ? undefined : setAnnul} />}
        </div>}
        <TextDialog open={restoring} busy={busy} title={`Restituir la cuenta de ${customer.name}`}
            description="Sus strikes quedan resueltos (siguen en el historial), se levanta la suspensión si la hay y vuelve a poder entrar y comprar en la tienda."
            label="Decisión del GAD Cevallos *" placeholder="Ej.: el cliente se acercó el 29/11 y pagó el pedido pendiente." confirmLabel="Restituir acceso"
            onClose={() => setRestoring(false)}
            onConfirm={note => void run(() => api.mutate(restoreCustomerMutation, { customerId: customer.customerId, note }), `${customer.name} recuperó su cuenta.`).then(done => done && setRestoring(false))} />
        <TextDialog open={!!annul} busy={busy} title="Anular strike" description="El strike deja de contar y queda en el historial como anulado, con este motivo."
            label="Por qué se anula *" placeholder="Ej.: el taller confirmó que el pago sí llegó." confirmLabel="Anular strike"
            onClose={() => setAnnul(null)}
            onConfirm={reason => annul && void run(() => api.mutate(annulMutation, { id: annul.id, reason }), 'Strike anulado.').then(done => done && setAnnul(null))} />
    </li>;
}

function CustomersTab() {
    const [search, setSearch] = useState('');
    const [open, setOpen] = useState('');
    const list = useQuery({
        queryKey: ['customer-reputations', search.trim()],
        queryFn: async () => ((await api.query(customersQuery, { search: search.trim() || null })) as { customerReputations: CustomerReputation[] }).customerReputations,
    });
    const items = list.data ?? [];
    return <div className="space-y-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar cliente por nombre o correo" />
        <p className="text-sm text-muted-foreground">Los talleres registran los strikes de sus clientes, uno por pedido. Con {MAX_STRIKES}, de uno o de varios talleres, la cuenta se bloquea.</p>
        {list.isLoading ? <p>Cargando…</p> : list.error ? <p role="alert" className="text-destructive">{errorText(list.error, 'No se pudo cargar la reputación.')}</p>
            : !items.length ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Ningún cliente tiene strikes{search.trim() ? ' con esta búsqueda' : ''}.</p>
                : <ul className="space-y-2">{items.map(customer => <CustomerRow key={customer.customerId} customer={customer} open={open === customer.customerId} onToggle={() => setOpen(current => current === customer.customerId ? '' : customer.customerId)} />)}</ul>}
    </div>;
}

// ---------- Taller ----------

function OwnReputation() {
    const { activeChannel } = useChannel();
    const mine = useQuery({
        queryKey: ['my-workshop-reputation', activeChannel?.id],
        queryFn: async () => ((await api.query(myWorkshopQuery)) as { myWorkshopReputation: SellerReputation }).myWorkshopReputation,
    });
    const strikes = useStrikes('SELLER', {});
    const level = mine.data;
    return <Card>
        <CardHeader>
            <CardTitle className="flex items-center gap-2">{level && level.active ? <ShieldAlert className="size-5 text-destructive" aria-hidden="true" /> : <ShieldCheck className="size-5 text-emerald-600" aria-hidden="true" />}Reputación de tu taller</CardTitle>
            <CardDescription>El GAD Cevallos registra un strike cuando un reclamo contra tu taller se confirma. Con {MAX_STRIKES} strikes tu taller pierde el acceso al panel y debes acercarte al GAD Cevallos para aclarar los problemas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            {level && <div className="flex flex-wrap items-center gap-3 rounded-md border p-3">
                <StrikeMeter active={level.active} max={level.max} blocked={level.blocked} size="lg" />
                <p className="text-sm">{level.active === 0 ? 'Sin strikes vigentes. ¡Sigue así!' : level.active === MAX_STRIKES - 1 ? 'Te queda un strike: el siguiente bloquea el acceso de tu taller.' : `Te quedan ${MAX_STRIKES - level.active} strikes antes del bloqueo.`}</p>
            </div>}
            {strikes.isLoading ? <p className="text-sm">Cargando…</p> : <StrikeList strikes={strikes.data ?? []} empty="Tu taller no tiene strikes." />}
        </CardContent>
    </Card>;
}

function CustomerStrikes() {
    const categories = useCategories('CUSTOMER');
    const strikes = useStrikes('CUSTOMER', {});
    const { busy, run } = useReputationAction();
    const [code, setCode] = useState('');
    const [lookup, setLookup] = useState('');
    const [dialog, setDialog] = useState(false);
    const [annul, setAnnul] = useState<Strike | null>(null);
    const { activeChannel } = useChannel();
    const preview = useQuery({
        queryKey: ['reputation-order', activeChannel?.id, lookup],
        queryFn: async () => ((await api.query(orderPreviewQuery, { orderCode: lookup })) as { reputationOrderPreview: OrderPreview }).reputationOrderPreview,
        enabled: !!lookup,
        retry: false,
    });
    const order = preview.data;
    const find = (event: FormEvent) => { event.preventDefault(); setLookup(code.trim().toUpperCase()); };
    const last = !!order && order.active === MAX_STRIKES - 1;
    return <Card>
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><UserRound className="size-5" aria-hidden="true" />Strikes a clientes</CardTitle>
            <CardDescription>Registra un strike al cliente de un pedido de tu taller cuando no cumple (por ejemplo, reserva y no paga). Tu taller tiene como máximo un strike vigente por cliente. Con {MAX_STRIKES} strikes, de tu taller o de otros, su cuenta se bloquea y solo el GAD Cevallos la revisa.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <form className="flex flex-wrap items-end gap-2" onSubmit={find}>
                <label className="min-w-56 flex-1 text-sm font-medium">Código del pedido
                    <input className={`${field} mt-1 font-mono uppercase`} value={code} maxLength={50} placeholder="Ej.: 6Q9A3K1ZB2" onChange={event => setCode(event.target.value)} />
                </label>
                <Button type="submit" variant="outline" disabled={!code.trim() || preview.isFetching}><Search className="mr-1 size-4" aria-hidden="true" />{preview.isFetching ? 'Buscando…' : 'Buscar pedido'}</Button>
            </form>
            {lookup && preview.error && <p role="alert" className="text-sm text-destructive">{errorText(preview.error, 'No se encontró el pedido.')}</p>}
            {order && <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3" data-order-preview={order.orderCode}>
                <div className="space-y-1 text-sm">
                    <p className="font-medium">{order.customerName} · pedido <span className="font-mono">{order.orderCode}</span></p>
                    <StrikeMeter active={order.active} max={order.max} blocked={order.blocked} />
                    {order.alreadyStruck && <p className="text-xs text-muted-foreground">Este pedido ya tiene un strike.</p>}
                    {!order.alreadyStruck && order.workshopStrikeActive && <p className="text-xs text-muted-foreground">Tu taller ya tiene un strike vigente con este cliente: no puedes registrar otro mientras siga vigente.</p>}
                    {order.blocked && <p className="text-xs text-destructive">La cuenta ya está bloqueada.</p>}
                </div>
                <Button type="button" variant="outline" className="text-destructive" disabled={busy || order.alreadyStruck || order.workshopStrikeActive || order.blocked} onClick={() => setDialog(true)}><ShieldAlert className="mr-1 size-4" aria-hidden="true" />Registrar strike</Button>
            </div>}
            <div className="space-y-2">
                <h3 className="text-sm font-semibold">Strikes que registraste</h3>
                {strikes.isLoading ? <p className="text-sm">Cargando…</p> : <StrikeList strikes={strikes.data ?? []} empty="Aún no registraste strikes a clientes." showCustomer onAnnul={setAnnul} />}
            </div>
        </CardContent>
        {order && <StrikeDialog open={dialog} busy={busy} categories={categories}
            title={`Strike a ${order.customerName}`}
            description={`Por el pedido ${order.orderCode}. El cliente ve el motivo en su cuenta de la tienda.`}
            warning={last ? `Es su tercer strike: la cuenta de ${order.customerName} quedará bloqueada y se cerrarán sus sesiones.` : null}
            onClose={() => setDialog(false)}
            onConfirm={input => void run(() => api.mutate(issueCustomerStrikeMutation, { input: { orderCode: order.orderCode, category: input.category, reason: input.reason } }), last ? `La cuenta de ${order.customerName} quedó bloqueada por ${MAX_STRIKES} strikes.` : 'Strike registrado.').then(done => { if (done) { setDialog(false); setCode(''); setLookup(''); } })} />}
        <TextDialog open={!!annul} busy={busy} title="Retirar strike" description="Solo si lo registraste por error. Deja de contar y queda en el historial como anulado. Con la cuenta del cliente bloqueada, solo el GAD Cevallos revisa su caso."
            label="Por qué lo retiras *" placeholder="Ej.: el pago sí llegó, era un retraso del banco." confirmLabel="Retirar strike"
            onClose={() => setAnnul(null)}
            onConfirm={reason => annul && void run(() => api.mutate(annulMutation, { id: annul.id, reason }), 'Strike retirado.').then(done => done && setAnnul(null))} />
    </Card>;
}

function ReputationPage() {
    const { channels } = useAuth();
    const superadmin = isSuperadmin(channels);
    const [tab, setTab] = useState<'cases' | 'sellers' | 'customers'>('cases');
    return <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
        <header className="flex items-start gap-3">
            <ShieldAlert className="mt-1 size-6 text-muted-foreground" aria-hidden="true" />
            <div>
                <h1 className="text-2xl font-semibold">Reputación</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    {superadmin
                        ? `Strikes de talleres y clientes. Con ${MAX_STRIKES} strikes, el taller o el cliente pierde el acceso y el GAD Cevallos decide si lo restituye.`
                        : `Tus strikes y los que registras a tus clientes. El máximo es ${MAX_STRIKES}.`}
                </p>
            </div>
        </header>
        {superadmin
            ? <Tabs value={tab} onValueChange={value => setTab(String(value) as typeof tab)}>
                <TabsList className="grid w-full grid-cols-3" data-reputation-tabs>
                    <TabsTrigger value="cases">Casos</TabsTrigger>
                    <TabsTrigger value="sellers">Talleres</TabsTrigger>
                    <TabsTrigger value="customers">Clientes</TabsTrigger>
                </TabsList>
                {/* ECOMM-173: reportes de talleres y reclamos de clientes, con la evidencia, para la decisión final. */}
                <TabsContent value="cases" className="pt-4"><CasesTab /></TabsContent>
                <TabsContent value="sellers" className="pt-4"><SellersTab /></TabsContent>
                <TabsContent value="customers" className="pt-4"><CustomersTab /></TabsContent>
            </Tabs>
            : <div className="space-y-5"><OwnReputation /><CustomerStrikes /></div>}
    </div>;
}

export const reputationRoute: DashboardRouteDefinition = {
    path: '/reputation',
    navMenuItem: { sectionId: 'multivendor', id: 'marketplace-reputation', title: 'Reputación', icon: ShieldAlert, requiresPermission: 'UpdateSeller' },
    loader: () => ({ breadcrumb: 'Reputación' }),
    component: ReputationPage,
};
