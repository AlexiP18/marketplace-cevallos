import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ECUADOR_PROVINCES, linesWeight, SHIPPING_ZONES, shippingCost, shippingZone, ZONE_LABELS, type CarrierRate, type ShippingZone } from '../shipping-rules';

type Carrier = { id: string; baseCarrierId: string | null; name: string; service: string; phone: string; email: string; website: string; trackingUrl: string; notes: string; active: boolean; rates: CarrierRate[] };
type Settings = { originProvince: string; originCanton: string; defaultPairWeightKg: number; communityShipping: boolean };
type Data = { warehouseShipping: { isBase: boolean; settings: Settings | null; carriers: Carrier[]; baseCarriers: Carrier[] } };

const carrierFields = 'id baseCarrierId name service phone email website trackingUrl notes active rates { zone includedKg basePrice extraKgPrice days }';
const query = `query WarehouseShipping { warehouseShipping { isBase settings { originProvince originCanton defaultPairWeightKg communityShipping } carriers { ${carrierFields} } baseCarriers { ${carrierFields} } } }`;
const saveSettings = `mutation SaveWarehouseShippingSettings($input: WarehouseShippingSettingsInput!) { saveWarehouseShippingSettings(input: $input) { isBase } }`;
const saveCarrier = `mutation SaveShippingCarrier($input: ShippingCarrierInput!) { saveShippingCarrier(input: $input) { id } }`;
const deleteCarrier = `mutation DeleteShippingCarrier($id: ID!) { deleteShippingCarrier(id: $id) }`;
const importCarrier = `mutation ImportBaseShippingCarrier($id: ID!) { importBaseShippingCarrier(baseCarrierId: $id) { id } }`;

const inputClass = 'mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm';
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const title = (province: string) => province.replace(/\b\p{L}/gu, letter => letter.toUpperCase());

/** Borrador de una zona en el editor: los precios en dólares, como los escribe el almacenista. */
type ZoneDraft = { enabled: boolean; includedKg: string; basePrice: string; extraKgPrice: string; days: string };
type CarrierDraft = Omit<Carrier, 'rates' | 'baseCarrierId' | 'id'> & { id?: string; zones: Record<ShippingZone, ZoneDraft> };

function toDraft(carrier?: Carrier): CarrierDraft {
    const zones = Object.fromEntries(SHIPPING_ZONES.map(zone => {
        const rate = carrier?.rates.find(item => item.zone === zone);
        return [zone, rate
            ? { enabled: true, includedKg: String(rate.includedKg), basePrice: (rate.basePrice / 100).toFixed(2), extraKgPrice: (rate.extraKgPrice / 100).toFixed(2), days: rate.days }
            : { enabled: false, includedKg: '2', basePrice: '', extraKgPrice: '', days: '' }];
    })) as Record<ShippingZone, ZoneDraft>;
    return { id: carrier?.id, name: carrier?.name ?? '', service: carrier?.service ?? '', phone: carrier?.phone ?? '', email: carrier?.email ?? '', website: carrier?.website ?? '', trackingUrl: carrier?.trackingUrl ?? '', notes: carrier?.notes ?? '', active: carrier?.active ?? true, zones };
}

/** Convierte el borrador; devuelve un mensaje si falta algo. El servidor repite la validación. */
export function draftRates(draft: CarrierDraft): CarrierRate[] | string {
    const rates: CarrierRate[] = [];
    for (const zone of SHIPPING_ZONES) {
        const item = draft.zones[zone];
        if (!item.enabled) continue;
        // Una zona activada sin precio o sin peso incluido no se guarda como envío gratis.
        if (!item.basePrice.trim() || !item.includedKg.trim()) return `Escribe el precio base y el peso incluido de la zona ${ZONE_LABELS[zone]}, o desactívala.`;
        const cents = (value: string) => Math.round(Number(value.replace(',', '.')) * 100);
        const base = cents(item.basePrice), extra = cents(item.extraKgPrice || '0'), kg = Number(item.includedKg.replace(',', '.'));
        if (!Number.isFinite(base) || base < 0 || !Number.isFinite(extra) || extra < 0 || !Number.isFinite(kg) || kg < 0) return `Revisa los valores de la zona ${ZONE_LABELS[zone]}.`;
        rates.push({ zone, includedKg: kg, basePrice: base, extraKgPrice: extra, days: item.days.trim() });
    }
    return rates.length ? rates : 'Activa al menos una zona con su precio.';
}

function CarrierEditor({ initial, onDone }: { initial?: Carrier; onDone: () => void }) {
    const client = useQueryClient();
    const [draft, setDraft] = useState(() => toDraft(initial));
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const set = (patch: Partial<CarrierDraft>) => setDraft(current => ({ ...current, ...patch }));
    const setZone = (zone: ShippingZone, patch: Partial<ZoneDraft>) => setDraft(current => ({ ...current, zones: { ...current.zones, [zone]: { ...current.zones[zone], ...patch } } }));

    async function save() {
        setFailure('');
        if (!draft.name.trim()) { setFailure('Escribe el nombre del transportista.'); return; }
        const rates = draftRates(draft);
        if (typeof rates === 'string') { setFailure(rates); return; }
        setBusy(true);
        try {
            const { zones: _zones, ...fields } = draft;
            await api.mutate(saveCarrier, { input: { ...fields, rates } });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            onDone();
        } catch (cause) { setFailure(reason(cause, 'No se pudo guardar el transportista.')); } finally { setBusy(false); }
    }

    const field = (key: 'name' | 'service' | 'phone' | 'email' | 'website' | 'trackingUrl', label: string, hint?: string) => (
        <label className="block text-sm font-medium">{label}
            <input value={draft[key]} onChange={event => set({ [key]: event.target.value })} className={inputClass} type={key === 'email' ? 'email' : 'text'} />
            {hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}
        </label>
    );
    return <div className="space-y-4 rounded-md border p-4">
        <div className="grid gap-3 @md:grid-cols-2">
            {field('name', 'Transportista *')}
            {field('service', 'Servicio', 'Por ejemplo: encomienda nacional puerta a puerta.')}
            {field('phone', 'Teléfono de la oficina o del contacto')}
            {field('email', 'Correo')}
            {field('website', 'Sitio web', 'https://…')}
            {field('trackingUrl', 'Enlace de rastreo', 'https://…; escribe {guia} donde va el número de guía.')}
        </div>
        <label className="block text-sm font-medium">Notas para el comprador y tu equipo
            <textarea value={draft.notes} onChange={event => set({ notes: event.target.value })} rows={2} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" />
        </label>
        <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Tarifas por zona (distancia) y peso</legend>
            <p className="text-xs text-muted-foreground">Precio base hasta el peso incluido, más el valor de cada kg adicional (o fracción). Las zonas se cuentan desde tu origen.</p>
            <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                    <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Zona</th><th>Incluye (kg)</th><th>Precio base ($)</th><th>Kg adicional ($)</th><th>Entrega</th></tr></thead>
                    <tbody>
                        {SHIPPING_ZONES.map(zone => {
                            const item = draft.zones[zone];
                            return <tr key={zone} className="border-t">
                                <td className="py-2 pr-2"><label className="flex items-center gap-2"><input type="checkbox" checked={item.enabled} onChange={event => setZone(zone, { enabled: event.target.checked })} />{ZONE_LABELS[zone]}</label></td>
                                {(['includedKg', 'basePrice', 'extraKgPrice'] as const).map(key => <td key={key} className="pr-2">
                                    <input aria-label={`${key} ${ZONE_LABELS[zone]}`} disabled={!item.enabled} inputMode="decimal" value={item[key]} onChange={event => setZone(zone, { [key]: event.target.value })} className="h-9 w-24 rounded-md border bg-background px-2" />
                                </td>)}
                                <td><input aria-label={`Entrega ${ZONE_LABELS[zone]}`} disabled={!item.enabled} value={item.days} onChange={event => setZone(zone, { days: event.target.value })} className="h-9 w-40 rounded-md border bg-background px-2" /></td>
                            </tr>;
                        })}
                    </tbody>
                </table>
            </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.active} onChange={event => set({ active: event.target.checked })} /> Ofrecer este transportista en el checkout</label>
        {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
        <div className="flex gap-2">
            <Button type="button" onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar transportista'}</Button>
            <Button type="button" variant="outline" onClick={onDone} disabled={busy}>Cancelar</Button>
        </div>
    </div>;
}

function CarrierSummary({ carrier, onEdit, onDelete }: { carrier: Carrier; onEdit: () => void; onDelete: () => void }) {
    return <div className="space-y-2 rounded-md border p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
                <p className="font-semibold">{carrier.name} {!carrier.active && <span className="ml-1 rounded bg-muted px-2 py-0.5 text-xs font-normal">No se ofrece</span>}</p>
                {carrier.service && <p className="text-sm text-muted-foreground">{carrier.service}</p>}
                {(carrier.phone || carrier.email) && <p className="text-xs text-muted-foreground">{[carrier.phone, carrier.email].filter(Boolean).join(' · ')}</p>}
            </div>
            <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={onEdit}>Editar</Button>
                <Button type="button" variant="outline" size="sm" onClick={onDelete}>Eliminar</Button>
            </div>
        </div>
        <ul className="grid gap-1 text-xs @md:grid-cols-2">
            {carrier.rates.map(rate => <li key={rate.zone}><strong>{ZONE_LABELS[rate.zone]}:</strong> {money(rate.basePrice)} hasta {rate.includedKg} kg{rate.extraKgPrice ? ` + ${money(rate.extraKgPrice)}/kg` : ''}{rate.days ? ` · ${rate.days}` : ''}</li>)}
        </ul>
        {carrier.notes && <p className="text-xs text-muted-foreground">{carrier.notes}</p>}
    </div>;
}

function SettingsCard({ settings }: { settings: Settings }) {
    const client = useQueryClient();
    const [draft, setDraft] = useState({ ...settings, weight: String(settings.defaultPairWeightKg) });
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useEffect(() => setDraft({ ...settings, weight: String(settings.defaultPairWeightKg) }), [settings]);
    async function save() {
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(saveSettings, { input: { originProvince: draft.originProvince, originCanton: draft.originCanton, defaultPairWeightKg: Number(draft.weight.replace(',', '.')), communityShipping: draft.communityShipping } });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            setMessage('Ajustes guardados.');
        } catch (cause) { setFailure(reason(cause, 'No se pudieron guardar los ajustes.')); } finally { setBusy(false); }
    }
    return <Card>
        <CardHeader>
            <CardTitle>Origen, peso y envío comunitario</CardTitle>
            <CardDescription>Desde dónde envías (para calcular la zona) y cuánto pesa un par con su caja si el producto no tiene su propio peso.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid gap-3 @md:grid-cols-3">
                <label className="block text-sm font-medium">Provincia de origen
                    <select value={draft.originProvince.toLowerCase()} onChange={event => setDraft({ ...draft, originProvince: title(event.target.value) })} className={inputClass}>
                        {ECUADOR_PROVINCES.map(province => <option key={province} value={province}>{title(province)}</option>)}
                    </select>
                </label>
                <label className="block text-sm font-medium">Cantón de origen
                    <input value={draft.originCanton} onChange={event => setDraft({ ...draft, originCanton: event.target.value })} className={inputClass} />
                </label>
                <label className="block text-sm font-medium">Peso por par con caja (kg)
                    <input inputMode="decimal" value={draft.weight} onChange={event => setDraft({ ...draft, weight: event.target.value })} className={inputClass} />
                </label>
            </div>
            <label className="flex items-start gap-3 rounded-md border p-3 text-sm">
                <input type="checkbox" className="mt-1" checked={draft.communityShipping} onChange={event => setDraft({ ...draft, communityShipping: event.target.checked })} />
                <span>
                    <strong>Envío comunitario.</strong> Si todos los talleres de un carrito lo tienen activado, el comprador paga un solo envío y
                    los talleres lo coordinan: el dueño del transportista elegido consolida el paquete y el costo se reparte según el peso de
                    los pares de cada uno. Si algún taller del carrito no lo tiene, cada taller cobra el envío de sus productos.
                </span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
                <Button type="button" onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar ajustes'}</Button>
                {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
                {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
            </div>
        </CardContent>
    </Card>;
}

/** Simulador: cuánto pagaría un comprador según la provincia, el cantón y los pares. */
function Simulator({ carriers, settings }: { carriers: Carrier[]; settings: Settings | null }) {
    const [province, setProvince] = useState('pichincha');
    const [city, setCity] = useState('Quito');
    const [pairs, setPairs] = useState('1');
    const origin = { province: settings?.originProvince ?? 'Tungurahua', canton: settings?.originCanton ?? 'Cevallos' };
    const zone = shippingZone(origin, { province, city });
    const weight = linesWeight([{ quantity: Math.max(1, Math.trunc(Number(pairs)) || 1) }], settings?.defaultPairWeightKg ?? 1);
    return <Card>
        <CardHeader><CardTitle>Simular un envío</CardTitle><CardDescription>Así se calcula el costo en el checkout.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
            <div className="grid gap-3 @md:grid-cols-3">
                <label className="block text-sm font-medium">Provincia de entrega
                    <select value={province} onChange={event => setProvince(event.target.value)} className={inputClass}>{ECUADOR_PROVINCES.map(item => <option key={item} value={item}>{title(item)}</option>)}</select>
                </label>
                <label className="block text-sm font-medium">Cantón o ciudad<input value={city} onChange={event => setCity(event.target.value)} className={inputClass} /></label>
                <label className="block text-sm font-medium">Pares<input inputMode="numeric" value={pairs} onChange={event => setPairs(event.target.value)} className={inputClass} /></label>
            </div>
            <p className="text-sm">Zona: <strong>{ZONE_LABELS[zone]}</strong> · Peso: <strong>{weight} kg</strong></p>
            <ul className="space-y-1 text-sm">
                {carriers.filter(carrier => carrier.active).map(carrier => {
                    const cost = shippingCost(carrier.rates, zone, weight);
                    return <li key={carrier.id}>{carrier.name}: {cost == null ? <span className="text-muted-foreground">no llega a esta zona</span> : <strong>{money(cost)}</strong>}</li>;
                })}
            </ul>
        </CardContent>
    </Card>;
}

function ShippingPage() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data, error, isLoading } = useQuery({ queryKey: ['warehouse-shipping', activeChannel?.id], queryFn: () => api.query(query) as Promise<Data> });
    const [editing, setEditing] = useState<string | 'new' | null>(null);
    const [importId, setImportId] = useState('');
    const [failure, setFailure] = useState('');

    if (isLoading) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
    if (error || !data) return <p role="alert" className="p-6 text-sm text-destructive">{reason(error, 'No se pudieron cargar los envíos.')}</p>;
    const { isBase, settings, carriers, baseCarriers } = data.warehouseShipping;
    const refresh = () => client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
    const available = baseCarriers.filter(base => !carriers.some(carrier => carrier.baseCarrierId === base.id));

    async function run(action: () => Promise<unknown>, fallback: string) {
        setFailure('');
        try { await action(); await refresh(); } catch (cause) { setFailure(reason(cause, fallback)); }
    }

    return <div className="mx-auto max-w-4xl space-y-4 p-4">
        <div>
            <h1 className="text-2xl font-semibold">{isBase ? 'Transportistas base' : 'Envíos'}</h1>
            <p className="text-sm text-muted-foreground">{isBase
                ? 'Lista base de transportistas del Ecuador con tarifas referenciales por zona y peso. Los almacenes la copian a su lista y ajustan sus precios; un almacén sin transportistas propios usa esta lista.'
                : 'Tus proveedores de envío, con sus datos y tarifas. En el checkout el comprador elige uno y paga según la zona de entrega y el peso de sus pares.'}</p>
        </div>
        {settings && <SettingsCard settings={settings} />}
        <Card>
            <CardHeader>
                <CardTitle>{isBase ? 'Lista base' : 'Mis transportistas'}</CardTitle>
                {!isBase && carriers.length === 0 && <CardDescription>Todavía no tienes transportistas propios: el checkout usa la lista base. Agrega desde la lista base los que usas y ajusta sus precios.</CardDescription>}
            </CardHeader>
            <CardContent className="space-y-3">
                {carriers.map(carrier => editing === carrier.id
                    ? <CarrierEditor key={carrier.id} initial={carrier} onDone={() => setEditing(null)} />
                    : <CarrierSummary key={carrier.id} carrier={carrier} onEdit={() => setEditing(carrier.id)}
                                      onDelete={() => { if (window.confirm(`¿Eliminar ${carrier.name}?`)) void run(() => api.mutate(deleteCarrier, { id: carrier.id }), 'No se pudo eliminar.'); }} />)}
                {editing === 'new' && <CarrierEditor onDone={() => setEditing(null)} />}
                {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
                <div className="flex flex-wrap items-end gap-3 border-t pt-3">
                    {editing !== 'new' && <Button type="button" variant="outline" onClick={() => setEditing('new')}>Agregar transportista</Button>}
                    {!isBase && available.length > 0 && <>
                        <label className="text-sm font-medium">Desde la lista base
                            <select value={importId} onChange={event => setImportId(event.target.value)} className={inputClass}>
                                <option value="">Elige un transportista…</option>
                                {available.map(base => <option key={base.id} value={base.id}>{base.name}</option>)}
                            </select>
                        </label>
                        <Button type="button" disabled={!importId} onClick={() => void run(async () => { await api.mutate(importCarrier, { id: importId }); setImportId(''); }, 'No se pudo agregar.')}>Agregar a mi lista</Button>
                    </>}
                </div>
            </CardContent>
        </Card>
        <Simulator carriers={carriers.length ? carriers : baseCarriers} settings={settings} />
    </div>;
}

export const shippingRoute: DashboardRouteDefinition = {
    path: '/shipping',
    navMenuItem: { sectionId: 'multivendor', id: 'warehouse-shipping', title: 'Envíos', icon: Truck, requiresPermission: 'ReadSeller' },
    loader: () => ({ breadcrumb: 'Envíos' }),
    component: ShippingPage,
};
