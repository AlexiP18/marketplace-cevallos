import { api, Button, Card, CardContent, CardHeader, CardTitle, useAuth, useQuery, useQueryClient, type DashboardRouteDefinition } from '@vendure/dashboard';
import { Loader2, Percent } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { parseRate, repricedPvp } from '../price-tax';
import { usePriceTax } from './components/price-tax';

const usageQuery = `query FootwearPriceTaxUsage { footwearPriceTaxUsage { warehouses variants } }`;
const updateMutation = `mutation UpdateFootwearPriceTax($input: UpdateFootwearPriceTaxInput!) { updateFootwearPriceTax(input: $input) { ratePercent } }`;
const percent = (rate: number) => `${new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 }).format(rate)} %`;
const money = (cents: number) => new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(cents / 100);
const count = (value: number, one: string, many: string) => `${new Intl.NumberFormat('es-EC').format(value)} ${value === 1 ? one : many}`;
/** PVP de ejemplo, en centavos. */
const SAMPLE = 4600;

const POLICIES = [
    { value: true, title: 'Recalcular el PVP', text: 'El precio sin IVA de cada par se mantiene y el comprador paga el IVA nuevo. Es la cuenta que hace la ficha del producto; los precios escritos a mano en la ficha también cambian.' },
    { value: false, title: 'Mantener el PVP', text: 'El comprador paga lo mismo y cambia el precio sin IVA que le queda a cada almacén. Los precios escritos a mano en la ficha no cambian; las variantes nuevas con precio sugerido sí usan el IVA nuevo.' },
] as const;

/**
 * ECOMM-219: porcentaje del IVA. Es una sola tasa para todos los almacenes, así que solo el superadministrador la cambia;
 * un almacén la ve aquí y en la ficha de sus productos.
 */
function PriceTaxPage() {
    const client = useQueryClient();
    const { channels } = useAuth();
    const editor = isSuperadmin(channels);
    const { tax, isLoading, isError } = usePriceTax();
    const { data: usage } = useQuery({ queryKey: ['footwear-price-tax-usage'], queryFn: () => api.query(usageQuery) as Promise<{ footwearPriceTaxUsage: { warehouses: number; variants: number } }>, enabled: editor });
    const [text, setText] = useState<string | null>(null);
    const [recalculate, setRecalculate] = useState(true);
    const [attempted, setAttempted] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');

    const current = tax?.ratePercent ?? 0;
    const value = text ?? String(current).replace('.', ',');
    const next = parseRate(value);
    const changed = next !== null && next !== current;
    const problem = next === null ? 'Escribe un porcentaje de 0 a 100, con dos decimales como máximo.' : !changed ? `El IVA ya es ${percent(current)}. Escribe otro porcentaje.` : '';
    const variants = usage?.footwearPriceTaxUsage.variants ?? 0;
    const samplePvp = changed && recalculate ? repricedPvp(SAMPLE, current, next) : SAMPLE;
    const sampleRate = next ?? current;
    const sampleNet = Math.round(samplePvp * 100 / (100 + sampleRate));

    function submit(event: FormEvent) {
        event.preventDefault();
        if (problem) { setAttempted(true); document.getElementById('iva-rate')?.focus(); return; }
        setConfirming(true);
    }
    async function save() {
        if (busy || next === null) return;
        setBusy(true);
        try {
            await api.mutate(updateMutation, { input: { ratePercent: next, recalculatePrices: recalculate } });
            await client.invalidateQueries({ queryKey: ['footwear-price-tax'] });
            setText(null); setAttempted(false); setConfirming(false);
            setMessage(recalculate ? `El IVA es ${percent(next)} y el PVP de ${count(variants, 'variante', 'variantes')} se recalculó.` : `El IVA es ${percent(next)}. Los PVP no cambiaron.`);
        } catch (cause) {
            setConfirming(false);
            setFailure(cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '') : 'No se pudo cambiar el IVA. Inténtalo de nuevo.');
        } finally { setBusy(false); }
    }

    return <div className="mx-auto max-w-5xl space-y-5 p-6" data-price-tax-page>
        <div><h1 className="text-2xl font-semibold">IVA</h1><p className="max-w-[65ch] text-sm text-muted-foreground">Porcentaje con el que se calcula el precio de venta al público de todos los productos.</p></div>
        {isError && <p role="alert" className="text-sm text-destructive">No se pudo cargar el IVA. Recarga la página para intentarlo de nuevo.</p>}
        {isLoading && <p aria-busy="true" className="text-sm text-muted-foreground">Cargando el IVA…</p>}
        {tax && <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <Card><CardHeader><CardTitle>IVA vigente</CardTitle></CardHeader><CardContent className="space-y-2">
                <p className="text-5xl font-semibold tabular-nums" data-current-rate>{percent(current)}</p>
                <p className="text-sm text-muted-foreground">{usage ? `Lo usan ${count(usage.footwearPriceTaxUsage.warehouses, 'almacén', 'almacenes')} y ${count(variants, 'variante', 'variantes')}.` : 'Es el mismo para todos los almacenes.'}</p>
            </CardContent></Card>
            <Card><CardHeader><CardTitle>{editor ? 'Cambiar el porcentaje' : 'Quién lo cambia'}</CardTitle></CardHeader><CardContent>
                {!editor && <p className="max-w-[65ch] text-sm">La administración del marketplace fija este porcentaje para todos los almacenes. Cuando cambie, la ficha de tus productos y las variantes nuevas usarán el nuevo. Si ves un porcentaje que ya no corresponde, escribe a la administración.</p>}
                {editor && <form onSubmit={submit} noValidate className="space-y-5">
                    <div className="max-w-56 text-sm">
                        <label htmlFor="iva-rate" className="font-medium">Porcentaje nuevo</label>
                        <div className="relative mt-1">
                            <input id="iva-rate" inputMode="decimal" autoComplete="off" value={value} disabled={busy} onChange={event => setText(event.target.value)} aria-invalid={attempted && Boolean(problem) || undefined} aria-describedby={attempted && problem ? 'iva-rate-error' : undefined}
                                className="h-11 w-full rounded-md border bg-background px-3 pr-10 text-base tabular-nums aria-invalid:border-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
                            <Percent className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        </div>
                        {attempted && problem && <p id="iva-rate-error" className="mt-1 text-xs text-destructive">{problem}</p>}
                    </div>
                    {tax.pricesIncludeTax && <fieldset className="space-y-2">
                        <legend className="mb-2 text-sm font-medium">Precios de las variantes que ya existen</legend>
                        <div className="grid gap-2 sm:grid-cols-2">{POLICIES.map(policy => <label key={policy.title} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
                            <input type="radio" name="iva-policy" checked={recalculate === policy.value} disabled={busy} onChange={() => setRecalculate(policy.value)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                            <span><span className="block font-medium">{policy.title}</span><span className="text-muted-foreground">{policy.text}</span></span>
                        </label>)}</div>
                    </fieldset>}
                    <p aria-live="polite" className="text-sm" data-rate-example>{changed
                        ? <>Un par que hoy se vende en {money(SAMPLE)} {samplePvp === SAMPLE ? 'sigue en' : 'pasa a'} <strong className="tabular-nums">{money(samplePvp)}</strong>: {money(sampleNet)} sin IVA más {money(samplePvp - sampleNet)} de IVA.</>
                        : <span className="text-muted-foreground">Escribe el porcentaje nuevo para ver cómo cambia un precio.</span>}</p>
                    <Button type="submit" aria-busy={busy || undefined}>{busy && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}Cambiar el IVA</Button>
                </form>}
            </CardContent></Card>
        </div>}
        {tax && <p className="max-w-[75ch] text-sm text-muted-foreground">Los pedidos ya hechos conservan el IVA con el que se cobraron. El buscador de la tienda tarda unos minutos en mostrar los precios nuevos.</p>}
        <ConfirmDialog open={confirming} onOpenChange={setConfirming} busy={busy} title={`¿Cambiar el IVA de ${percent(current)} a ${percent(next ?? current)}?`}
            description={`${recalculate && tax?.pricesIncludeTax ? `Se recalcula el PVP de ${count(variants, 'variante', 'variantes')}.` : 'Los PVP actuales no cambian.'} Se aplica a todos los almacenes desde este momento.`}
            confirmLabel={busy ? 'Cambiando…' : 'Cambiar el IVA'} onConfirm={save} />
    </div>;
}

/** En el menú Multivendedor; se agrega con `navSections` (ECOMM-234). */
export const priceTaxMenuItem = { id: 'footwear-price-tax', title: 'IVA', url: '/iva', icon: Percent, requiresPermission: 'ReadProduct' };

export const priceTaxRoute: DashboardRouteDefinition = {
    path: '/iva',
    loader: () => ({ breadcrumb: 'IVA' }),
    component: () => <PriceTaxPage />,
};
