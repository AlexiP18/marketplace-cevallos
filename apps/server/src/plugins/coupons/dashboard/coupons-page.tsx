import { api, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, useAuth, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { Copy, Search, Shuffle, TicketPercent, Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { COUPON_LIMITS, normalizeCouponCode, validateCoupon } from '../coupon-rules';

type Product = { id: string; name: string };
type Coupon = {
    id: string; code: string; percent: number; enabled: boolean; endsAt: string | null; usageLimit: number | null; perCustomerUsageLimit: number | null;
    uses: number; createdAt: string; workshop: string; products: Product[];
};

const FIELDS = 'id code percent enabled endsAt usageLimit perCustomerUsageLimit uses createdAt workshop products { id name }';
const listQuery = `query MarketplaceCoupons { marketplaceCoupons { ${FIELDS} } }`;
const productsQuery = `query MarketplaceCouponProducts($search: String) { marketplaceCouponProducts(search: $search) { id name } }`;
const createMutation = `mutation CreateMarketplaceCoupon($input: MarketplaceCouponInput!) { createMarketplaceCoupon(input: $input) { id } }`;
const enabledMutation = `mutation SetMarketplaceCouponEnabled($id: ID!, $enabled: Boolean!) { setMarketplaceCouponEnabled(id: $id, enabled: $enabled) { id } }`;
const deleteMutation = `mutation DeleteMarketplaceCoupon($id: ID!) { deleteMarketplaceCoupon(id: $id) }`;
const field = 'mt-1 block h-9 w-full rounded-md border bg-background px-2 text-sm';
const errorText = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)).replace(/^GraphQL Request Error:\s*/i, '').split('\n')[0];
const date = (value: string) => new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' }).format(new Date(value));
/** Código fácil de dictar por WhatsApp: sin letras que se confunden (O/0, I/1). */
const randomCode = () => `CALZ-${Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')}`;

function status(coupon: Coupon): { label: string; variant: 'secondary' | 'outline' | 'destructive' } {
    if (coupon.endsAt && new Date(coupon.endsAt) <= new Date()) return { label: 'Vencido', variant: 'destructive' };
    if (coupon.usageLimit && coupon.uses >= coupon.usageLimit) return { label: 'Sin usos', variant: 'destructive' };
    return coupon.enabled ? { label: 'Activo', variant: 'secondary' } : { label: 'Desactivado', variant: 'outline' };
}

function CouponForm({ onCreated }: { onCreated: () => Promise<unknown> }) {
    const id = useId();
    const { activeChannel } = useChannel();
    const [code, setCode] = useState(randomCode);
    const [percent, setPercent] = useState(10);
    const [search, setSearch] = useState('');
    const [selected, setSelected] = useState<Product[]>([]);
    const [endsAt, setEndsAt] = useState('');
    const [usageLimit, setUsageLimit] = useState('');
    const [perCustomer, setPerCustomer] = useState('1');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const products = useQuery({
        queryKey: ['coupon-products', activeChannel?.id, search.trim()],
        queryFn: async () => ((await api.query(productsQuery, { search: search.trim() || null })) as { marketplaceCouponProducts: Product[] }).marketplaceCouponProducts,
    });
    const toggle = (product: Product) => setSelected(current => current.some(item => item.id === product.id) ? current.filter(item => item.id !== product.id) : [...current, product]);

    async function submit(event: FormEvent) {
        event.preventDefault();
        const input = {
            code, percent, productIds: selected.map(product => product.id),
            // La fecha es el último día válido, hasta el final del día.
            endsAt: endsAt ? new Date(`${endsAt}T23:59:59`).toISOString() : null,
            usageLimit: usageLimit ? Number(usageLimit) : null, perCustomerUsageLimit: perCustomer ? Number(perCustomer) : null,
        };
        const checked = validateCoupon(input);
        if ('error' in checked) { setError(checked.error); return; }
        setBusy(true); setError('');
        try {
            await api.mutate(createMutation, { input });
            showActionToast(`Cupón ${normalizeCouponCode(code)} creado. Compártelo con tu cliente.`, 'success');
            setCode(randomCode()); setSelected([]); setEndsAt(''); setUsageLimit(''); setPerCustomer('1');
            await onCreated();
        } catch (cause) { setError(errorText(cause)); }
        finally { setBusy(false); }
    }

    return <Card>
        <CardHeader>
            <CardTitle>Nuevo cupón</CardTitle>
            <CardDescription>El cliente lo escribe en el paso «Pago», antes de enviar el comprobante. El descuento se aplica a cada producto elegido por separado y baja lo que te paga.</CardDescription>
        </CardHeader>
        <CardContent>
            <form className="space-y-4" onSubmit={submit} noValidate>
                <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
                    <div className="text-sm">
                        <label htmlFor={`${id}-code`}>Código</label>
                        <div className="mt-1 flex gap-2">
                            <input id={`${id}-code`} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 font-mono text-sm uppercase" value={code} maxLength={COUPON_LIMITS.codeMax} onChange={event => setCode(event.target.value.toUpperCase())} />
                            <Button type="button" variant="outline" size="icon" aria-label="Generar otro código" title="Generar otro código" onClick={() => setCode(randomCode())}><Shuffle className="size-4" aria-hidden="true" /></Button>
                        </div>
                    </div>
                    <label className="text-sm">Descuento (%)<input type="number" min={COUPON_LIMITS.percentMin} max={COUPON_LIMITS.percentMax} step={1} className={field} value={percent} onChange={event => setPercent(Number(event.target.value))} /></label>
                </div>
                <fieldset className="space-y-2 rounded-md border p-3">
                    <legend className="px-1 text-sm font-medium">Productos ({selected.length} elegidos)</legend>
                    <label className="relative block"><span className="sr-only">Buscar producto</span>
                        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden="true" />
                        <input type="search" className="h-9 w-full rounded-md border bg-background pl-8 pr-2 text-sm" placeholder="Buscar producto" value={search} onChange={event => setSearch(event.target.value)} />
                    </label>
                    {selected.length > 0 && <div className="flex flex-wrap gap-1">{selected.map(product => <Badge key={product.id} variant="secondary" className="gap-1">{product.name}
                        <button type="button" className="ml-0.5 rounded-full px-1 hover:bg-muted-foreground/20" aria-label={`Quitar ${product.name}`} onClick={() => toggle(product)}>×</button></Badge>)}</div>}
                    <ul className="max-h-48 space-y-1 overflow-y-auto" aria-label="Productos de tu taller">
                        {products.isLoading ? <li className="text-sm text-muted-foreground">Cargando…</li>
                            : !(products.data ?? []).length ? <li className="text-sm text-muted-foreground">No hay productos con esa búsqueda.</li>
                                : (products.data ?? []).map(product => <li key={product.id}><label className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 text-sm hover:bg-muted">
                                    <input type="checkbox" checked={selected.some(item => item.id === product.id)} onChange={() => toggle(product)} />{product.name}
                                </label></li>)}
                    </ul>
                </fieldset>
                <div className="grid items-start gap-3 sm:grid-cols-3">
                    <label className="text-sm">Válido hasta (opcional)<input type="date" className={field} value={endsAt} onChange={event => setEndsAt(event.target.value)} /></label>
                    <label className="text-sm">Usos en total (opcional)<input type="number" min={1} step={1} className={field} value={usageLimit} placeholder="Sin límite" onChange={event => setUsageLimit(event.target.value)} /></label>
                    <label className="text-sm">Usos por cliente<input type="number" min={1} step={1} className={field} value={perCustomer} placeholder="Sin límite" onChange={event => setPerCustomer(event.target.value)} /></label>
                </div>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button type="submit" disabled={busy}><TicketPercent className="mr-1 size-4" aria-hidden="true" />{busy ? 'Creando…' : 'Crear cupón'}</Button>
            </form>
        </CardContent>
    </Card>;
}

function CouponCard({ coupon, onChanged, showWorkshop = false }: { coupon: Coupon; onChanged: () => Promise<unknown>; showWorkshop?: boolean }) {
    const [busy, setBusy] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const state = status(coupon);
    async function run(action: () => Promise<unknown>, success: string) {
        setBusy(true);
        try { await action(); await onChanged(); showActionToast(success, 'success'); }
        catch (cause) { showActionToast(errorText(cause), 'error'); }
        finally { setBusy(false); setConfirm(false); }
    }
    return <li className="space-y-2 rounded-lg border p-4" data-coupon={coupon.code}>
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
                <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-lg font-bold">{coupon.code}</span>{showWorkshop && <span className="text-sm text-muted-foreground">{coupon.workshop}</span>}<Badge>-{coupon.percent} %</Badge><Badge variant={state.variant}>{state.label}</Badge></p>
                <p className="text-xs text-muted-foreground">
                    {coupon.usageLimit ? `${coupon.uses} de ${coupon.usageLimit} usos` : `${coupon.uses} ${coupon.uses === 1 ? 'uso' : 'usos'}`}
                    {coupon.perCustomerUsageLimit ? ` · ${coupon.perCustomerUsageLimit} por cliente` : ''}
                    {coupon.endsAt ? ` · válido hasta el ${date(coupon.endsAt)}` : ' · sin vencimiento'}
                </p>
            </div>
            <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(coupon.code).then(() => showActionToast('Código copiado.', 'success'))}><Copy className="mr-1 size-4" aria-hidden="true" />Copiar</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(() => api.mutate(enabledMutation, { id: coupon.id, enabled: !coupon.enabled }), coupon.enabled ? 'Cupón desactivado.' : 'Cupón activado.')}>{coupon.enabled ? 'Desactivar' : 'Activar'}</Button>
                <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => setConfirm(true)}><Trash2 className="mr-1 size-4" aria-hidden="true" />Borrar</Button>
            </div>
        </div>
        <p className="text-sm"><span className="text-muted-foreground">Aplica a: </span>{coupon.products.map(product => product.name).join(' · ') || '—'}</p>
        <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Borrar el cupón ${coupon.code}`} variant="destructive" busy={busy} confirmLabel="Borrar cupón"
            description="Ya no se podrá usar. Los pedidos que lo usaron conservan su descuento."
            onConfirm={() => run(() => api.mutate(deleteMutation, { id: coupon.id }), 'Cupón borrado.')} />
    </li>;
}

function CouponsPage() {
    const { activeChannel } = useChannel();
    const { channels } = useAuth();
    // El superadministrador revisa los cupones de todos los talleres; los crea cada taller.
    const superadmin = isSuperadmin(channels);
    const client = useQueryClient();
    const list = useQuery({
        queryKey: ['marketplace-coupons', activeChannel?.id],
        queryFn: async () => ((await api.query(listQuery)) as { marketplaceCoupons: Coupon[] }).marketplaceCoupons,
    });
    const refresh = () => client.invalidateQueries({ queryKey: ['marketplace-coupons'] });
    const coupons = list.data ?? [];
    return <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
        <header className="flex items-start gap-3">
            <TicketPercent className="mt-1 size-6 text-muted-foreground" aria-hidden="true" />
            <div>
                <h1 className="text-2xl font-semibold">Cupones</h1>
                <p className="mt-1 text-sm text-muted-foreground">{superadmin ? 'Cupones que los talleres crearon para sus clientes.' : 'Descuentos para tus clientes sobre tus productos, por ejemplo cuando te piden una rebaja por WhatsApp.'}</p>
            </div>
        </header>
        {!superadmin && <CouponForm onCreated={refresh} />}
        <section className="space-y-3" aria-labelledby="coupons-list">
            <h2 id="coupons-list" className="text-lg font-semibold">{superadmin ? 'Cupones de los talleres' : 'Tus cupones'}</h2>
            {list.isLoading ? <p>Cargando…</p> : list.error ? <p role="alert" className="text-destructive">{errorText(list.error)}</p>
                : !coupons.length ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Aún no tienes cupones. Crea el primero arriba y compártelo con tu cliente.</p>
                    : <ul className="space-y-3">{coupons.map(coupon => <CouponCard key={coupon.id} coupon={coupon} onChanged={refresh} showWorkshop={superadmin} />)}</ul>}
        </section>
    </div>;
}

/** En el menú Multivendedor; se agrega con `navSections` (ECOMM-234). */
export const couponsMenuItem = { id: 'marketplace-coupons', title: 'Cupones', url: '/coupons', icon: TicketPercent, requiresPermission: 'UpdateSeller' };

export const couponsRoute: DashboardRouteDefinition = {
    path: '/coupons',
    loader: () => ({ breadcrumb: 'Cupones' }),
    component: CouponsPage,
};
