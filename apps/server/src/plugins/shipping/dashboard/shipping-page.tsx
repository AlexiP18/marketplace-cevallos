import { api, AssetPickerDialog, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, Switch, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Bus, Calculator, Minus, Plus, RotateCw, Store, Truck } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
    CARRIER_KIND_LABELS,
    CARRIER_KINDS,
    ECUADOR_PROVINCES,
    kgToLb,
    lbToKg,
    ORIGIN_PROVINCE,
    PAIR_WEIGHT_LIMITS_LB,
    PROVINCE_LABELS,
    provinceRateTable,
    REFERENCE_PAIRS,
    SHIPPING_ZONES,
    shippingCostDetail,
    shippingZone,
    ZONE_LABELS,
    type CarrierKind,
    type CarrierRate,
    type ShippingZone,
} from '../shipping-rules';

type Logo = { id: string; preview: string };
type Carrier = {
    id: string; baseCarrierId: string | null; kind: CarrierKind; logo: Logo | null; name: string; service: string; phone: string; email: string; website: string;
    trackingUrl: string; notes: string; active: boolean; offered: boolean; customRates: boolean; rates: CarrierRate[];
};
type Settings = { originProvince: string; originCanton: string; defaultPairWeightKg: number; communityShipping: boolean };
type Data = { warehouseShipping: { isBase: boolean; settings: Settings | null; carriers: Carrier[]; baseCarriers: Carrier[]; cantons: string[] } };
type Rotation = { communityShippingRotation: { round: number; members: Array<{ channelId: string; workshop: string; servedThisRound: boolean; lastTurnAt: string | null; isCurrentChannel: boolean }> } };

const carrierFields = 'id baseCarrierId kind logo { id preview } name service phone email website trackingUrl notes active offered customRates rates { zone includedKg basePrice extraKgPrice days }';
const query = `query WarehouseShipping { warehouseShipping { isBase cantons settings { originProvince originCanton defaultPairWeightKg communityShipping } carriers { ${carrierFields} } baseCarriers { ${carrierFields} } } }`;
const rotationQuery = `query CommunityShippingRotation { communityShippingRotation { round members { channelId workshop servedThisRound lastTurnAt isCurrentChannel } } }`;
const saveSettings = `mutation SaveWarehouseShippingSettings($input: WarehouseShippingSettingsInput!) { saveWarehouseShippingSettings(input: $input) { isBase } }`;
const setCommunity = `mutation SetCommunityShipping($enabled: Boolean!) { setCommunityShipping(enabled: $enabled) { isBase } }`;
const setOffered = `mutation SetShippingCarrierOffered($carrierId: ID!, $offered: Boolean!) { setShippingCarrierOffered(carrierId: $carrierId, offered: $offered) { isBase } }`;
const saveOwnRates = `mutation SaveOwnDeliveryRates($carrierId: ID!, $rates: [ShippingCarrierRateInput!]!) { saveOwnDeliveryRates(carrierId: $carrierId, rates: $rates) { isBase } }`;
const saveCarrier = `mutation SaveShippingCarrier($input: ShippingCarrierInput!) { saveShippingCarrier(input: $input) { id } }`;
const deleteCarrier = `mutation DeleteShippingCarrier($id: ID!) { deleteShippingCarrier(id: $id) }`;

const inputClass = 'mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm';
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const lb = (kg: number) => `${kgToLb(kg).toFixed(2)} lb`;
const KIND_ICONS: Record<CarrierKind, typeof Truck> = { COURIER: Truck, BUS: Bus, OWN_DELIVERY: Store };
const KIND_HINTS: Record<CarrierKind, string> = {
    COURIER: 'Empresas dedicadas a envíos, como Servientrega o Tramaco.',
    BUS: 'Encomiendas que gestionan las cooperativas de buses; el comprador retira en la terminal.',
    OWN_DELIVERY: 'El taller entrega en persona. Cada almacén ajusta su costo.',
};
const PROVINCES = [...ECUADOR_PROVINCES].sort((a, b) => PROVINCE_LABELS[a].localeCompare(PROVINCE_LABELS[b], 'es'));

function CarrierLogo({ carrier, size = 'size-10' }: { carrier: Pick<Carrier, 'logo' | 'kind' | 'name'>; size?: string }) {
    const Icon = KIND_ICONS[carrier.kind] ?? Truck;
    return carrier.logo
        ? <img src={`${carrier.logo.preview}?preset=tiny`} alt={`Logo de ${carrier.name}`} className={`${size} shrink-0 rounded-md border bg-white object-contain p-0.5`} />
        : <span className={`${size} flex shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground`} aria-hidden="true"><Icon className="size-5" /></span>;
}

/** Contador de libras con dos decimales: botones − y + de 0,05 lb y el campo para escribir el valor. */
export function WeightCounter({ id, valueLb, onChange, disabled }: { id: string; valueLb: string; onChange: (value: string) => void; disabled?: boolean }) {
    const step = (delta: number) => {
        const current = Number(valueLb.replace(',', '.'));
        const next = Math.min(PAIR_WEIGHT_LIMITS_LB.max, Math.max(PAIR_WEIGHT_LIMITS_LB.min, (Number.isFinite(current) ? current : 0) + delta));
        onChange(next.toFixed(2));
    };
    return <div className="mt-1 flex h-9 items-stretch overflow-hidden rounded-md border bg-background" data-weight-counter>
        <button type="button" className="px-2 hover:bg-muted disabled:opacity-50" onClick={() => step(-PAIR_WEIGHT_LIMITS_LB.step)} disabled={disabled} aria-label="Restar 0,05 lb"><Minus className="size-4" /></button>
        <input id={id} type="number" inputMode="decimal" min={PAIR_WEIGHT_LIMITS_LB.min} max={PAIR_WEIGHT_LIMITS_LB.max} step={0.01} value={valueLb} disabled={disabled}
            onChange={event => onChange(event.target.value)} onBlur={() => { const value = Number(valueLb.replace(',', '.')); if (Number.isFinite(value) && value > 0) onChange(value.toFixed(2)); }}
            className="w-full min-w-0 border-x bg-transparent px-2 text-center text-sm tabular-nums outline-none" />
        <span className="flex items-center px-2 text-xs text-muted-foreground">lb</span>
        <button type="button" className="border-l px-2 hover:bg-muted disabled:opacity-50" onClick={() => step(PAIR_WEIGHT_LIMITS_LB.step)} disabled={disabled} aria-label="Sumar 0,05 lb"><Plus className="size-4" /></button>
    </div>;
}

/** Libras escritas (con coma o punto, hasta dos decimales) a kg; null si no son válidas. */
export function parsePairWeightLb(value: string): number | null {
    const text = value.trim().replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
    const pounds = Number(text);
    return pounds >= PAIR_WEIGHT_LIMITS_LB.min && pounds <= PAIR_WEIGHT_LIMITS_LB.max ? lbToKg(pounds) : null;
}

// ---------- Tarifas por zona ----------

/** Borrador de una zona en el editor: los precios en dólares, como se escriben. */
type ZoneDraft = { enabled: boolean; includedKg: string; basePrice: string; extraKgPrice: string; days: string };
type ZonesDraft = Record<ShippingZone, ZoneDraft>;

function toZones(rates: CarrierRate[] | undefined): ZonesDraft {
    return Object.fromEntries(SHIPPING_ZONES.map(zone => {
        const rate = rates?.find(item => item.zone === zone);
        return [zone, rate
            ? { enabled: true, includedKg: String(rate.includedKg), basePrice: (rate.basePrice / 100).toFixed(2), extraKgPrice: (rate.extraKgPrice / 100).toFixed(2), days: rate.days }
            : { enabled: false, includedKg: '2', basePrice: '', extraKgPrice: '', days: '' }];
    })) as ZonesDraft;
}

/** Convierte el borrador; devuelve un mensaje si falta algo. El servidor repite la validación. */
export function draftRates(draft: { zones: ZonesDraft }): CarrierRate[] | string {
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

function RatesEditor({ zones, onChange }: { zones: ZonesDraft; onChange: (zones: ZonesDraft) => void }) {
    const setZone = (zone: ShippingZone, patch: Partial<ZoneDraft>) => onChange({ ...zones, [zone]: { ...zones[zone], ...patch } });
    return <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Tarifas por zona (distancia desde Tungurahua) y peso</legend>
        <p className="text-xs text-muted-foreground">Precio base hasta el peso incluido, más el valor de cada kg adicional (o fracción). 1 kg = 2,20 lb.</p>
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Zona</th><th>Incluye (kg)</th><th>Precio base ($)</th><th>Kg adicional ($)</th><th>Entrega</th></tr></thead>
                <tbody>
                    {SHIPPING_ZONES.map(zone => {
                        const item = zones[zone];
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
    </fieldset>;
}

function RatesSummary({ rates }: { rates: CarrierRate[] }) {
    return <ul className="grid gap-1 text-xs @md:grid-cols-2">
        {rates.map(rate => <li key={rate.zone}><strong>{ZONE_LABELS[rate.zone]}:</strong> {money(rate.basePrice)} hasta {rate.includedKg} kg ({lb(rate.includedKg)}){rate.extraKgPrice ? ` + ${money(rate.extraKgPrice)}/kg` : ''}{rate.days ? ` · ${rate.days}` : ''}</li>)}
    </ul>;
}

// ---------- Superadministrador: lista de transportistas ----------

type CarrierDraft = Omit<Carrier, 'rates' | 'baseCarrierId' | 'id' | 'offered' | 'customRates'> & { id?: string; zones: ZonesDraft };

function toDraft(kind: CarrierKind, carrier?: Carrier): CarrierDraft {
    return {
        id: carrier?.id, kind: carrier?.kind ?? kind, logo: carrier?.logo ?? null, name: carrier?.name ?? '', service: carrier?.service ?? '', phone: carrier?.phone ?? '',
        email: carrier?.email ?? '', website: carrier?.website ?? '', trackingUrl: carrier?.trackingUrl ?? '', notes: carrier?.notes ?? '', active: carrier?.active ?? true, zones: toZones(carrier?.rates),
    };
}

function CarrierEditor({ kind, initial, onDone }: { kind: CarrierKind; initial?: Carrier; onDone: () => void }) {
    const client = useQueryClient();
    const [draft, setDraft] = useState(() => toDraft(kind, initial));
    const [picking, setPicking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    const set = (patch: Partial<CarrierDraft>) => setDraft(current => ({ ...current, ...patch }));

    async function save() {
        setFailure('');
        if (!draft.name.trim()) { setFailure('Escribe el nombre del transportista.'); return; }
        const rates = draftRates(draft);
        if (typeof rates === 'string') { setFailure(rates); return; }
        setBusy(true);
        try {
            const { zones: _zones, logo, ...fields } = draft;
            await api.mutate(saveCarrier, { input: { ...fields, logoAssetId: logo?.id ?? null, rates } });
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
    return <div className="space-y-4 rounded-md border p-4" data-carrier-editor>
        <div className="flex flex-wrap items-center gap-3">
            <CarrierLogo carrier={draft} size="size-14" />
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)}>{draft.logo ? 'Cambiar logo' : 'Elegir o subir logo'}</Button>
                {draft.logo && <Button type="button" variant="ghost" size="sm" onClick={() => set({ logo: null })}>Quitar logo</Button>}
            </div>
            <AssetPickerDialog open={picking} onClose={() => setPicking(false)} title="Seleccionar logo" multiSelect={false}
                onSelect={assets => { const asset = assets[0]; if (asset) set({ logo: { id: String(asset.id), preview: asset.preview } }); setPicking(false); }} />
        </div>
        <div className="grid gap-3 @md:grid-cols-2">
            <label className="block text-sm font-medium">Tipo *
                <select value={draft.kind} onChange={event => set({ kind: event.target.value as CarrierKind })} className={inputClass}>
                    {CARRIER_KINDS.map(item => <option key={item} value={item}>{CARRIER_KIND_LABELS[item]}</option>)}
                </select>
            </label>
            {field('name', 'Nombre *', draft.kind === 'BUS' ? 'Por ejemplo: Cooperativa de Transportes Cevallos.' : undefined)}
            {field('service', 'Servicio', 'Por ejemplo: encomienda nacional puerta a puerta.')}
            {field('phone', 'Teléfono de la oficina o del contacto')}
            {field('email', 'Correo')}
            {field('website', 'Sitio web', 'https://…')}
            {field('trackingUrl', 'Enlace de rastreo', 'https://…; escribe {guia} donde va el número de guía.')}
        </div>
        <label className="block text-sm font-medium">Notas para el comprador y los almacenes
            <textarea value={draft.notes} onChange={event => set({ notes: event.target.value })} rows={2} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" />
        </label>
        <RatesEditor zones={draft.zones} onChange={zones => set({ zones })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.active} onChange={event => set({ active: event.target.checked })} /> Disponible para los almacenes</label>
        {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
        <div className="flex gap-2">
            <Button type="button" onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar transportista'}</Button>
            <Button type="button" variant="outline" onClick={onDone} disabled={busy}>Cancelar</Button>
        </div>
    </div>;
}

/** Tarifas de la entrega propia del almacén (lo único que edita un almacén, ECOMM-138). */
function OwnDeliveryEditor({ carrier, onDone }: { carrier: Carrier; onDone: () => void }) {
    const client = useQueryClient();
    const [zones, setZones] = useState(() => toZones(carrier.rates));
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    async function save(rates: CarrierRate[] | string) {
        setFailure('');
        if (typeof rates === 'string') { setFailure(rates); return; }
        setBusy(true);
        try {
            await api.mutate(saveOwnRates, { carrierId: carrier.id, rates });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            onDone();
        } catch (cause) { setFailure(reason(cause, 'No se pudo guardar el costo.')); } finally { setBusy(false); }
    }
    return <div className="space-y-3 rounded-md border bg-muted/30 p-3" data-own-delivery-editor>
        <RatesEditor zones={zones} onChange={setZones} />
        {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
        <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => void save(draftRates({ zones }))} disabled={busy}>{busy ? 'Guardando…' : 'Guardar costo'}</Button>
            {carrier.customRates && <Button type="button" size="sm" variant="outline" onClick={() => void save([])} disabled={busy}>Usar el costo de la lista</Button>}
            <Button type="button" size="sm" variant="ghost" onClick={onDone} disabled={busy}>Cancelar</Button>
        </div>
    </div>;
}

function CarrierCard({ carrier, isBase, actions, children }: { carrier: Carrier; isBase: boolean; actions: ReactNode; children?: ReactNode }) {
    return <div className={`space-y-2 rounded-md border p-4 ${!isBase && !carrier.offered ? 'opacity-70' : ''}`} data-carrier={carrier.id}>
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-3">
                <CarrierLogo carrier={carrier} />
                <div className="min-w-0">
                    <p className="font-semibold">{carrier.name}
                        {isBase && !carrier.active && <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs font-normal">No disponible</span>}
                        {!isBase && carrier.customRates && <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-xs font-normal text-primary">Tu costo</span>}
                    </p>
                    {carrier.service && <p className="text-sm text-muted-foreground">{carrier.service}</p>}
                    {(carrier.phone || carrier.email) && <p className="text-xs text-muted-foreground">{[carrier.phone, carrier.email].filter(Boolean).join(' · ')}</p>}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
        <RatesSummary rates={carrier.rates} />
        {carrier.notes && <p className="text-xs text-muted-foreground">{carrier.notes}</p>}
        {children}
    </div>;
}

function CarrierSections({ carriers, isBase, onChanged }: { carriers: Carrier[]; isBase: boolean; onChanged: () => Promise<unknown> }) {
    const [editing, setEditing] = useState<string | null>(null);
    const [failure, setFailure] = useState('');
    const [busy, setBusy] = useState('');
    async function run(key: string, action: () => Promise<unknown>, fallback: string) {
        setFailure(''); setBusy(key);
        try { await action(); await onChanged(); } catch (cause) { setFailure(reason(cause, fallback)); } finally { setBusy(''); }
    }
    return <div className="space-y-4">
        {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
        {CARRIER_KINDS.map(kind => {
            const list = carriers.filter(carrier => carrier.kind === kind);
            if (!isBase && !list.length) return null;
            const Icon = KIND_ICONS[kind];
            return <Card key={kind} data-carrier-kind={kind}>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Icon className="size-5 text-muted-foreground" aria-hidden="true" />{CARRIER_KIND_LABELS[kind]}</CardTitle>
                    <CardDescription>{KIND_HINTS[kind]}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    {list.map(carrier => isBase && editing === carrier.id
                        ? <CarrierEditor key={carrier.id} kind={kind} initial={carrier} onDone={() => setEditing(null)} />
                        : <CarrierCard key={carrier.id} carrier={carrier} isBase={isBase} actions={isBase
                            ? <>
                                <Button type="button" variant="outline" size="sm" onClick={() => setEditing(carrier.id)}>Editar</Button>
                                <Button type="button" variant="outline" size="sm" disabled={busy === carrier.id} onClick={() => { if (window.confirm(`¿Eliminar ${carrier.name}? Los almacenes dejarán de ofrecerlo.`)) void run(carrier.id, () => api.mutate(deleteCarrier, { id: carrier.id }), 'No se pudo eliminar.'); }}>Eliminar</Button>
                            </>
                            : <>
                                {kind === 'OWN_DELIVERY' && carrier.offered && editing !== carrier.id && <Button type="button" variant="outline" size="sm" onClick={() => setEditing(carrier.id)}>Editar costo</Button>}
                                <label className="flex items-center gap-2 text-sm">
                                    <Switch checked={carrier.offered} disabled={busy === carrier.id} aria-label={`Ofrecer ${carrier.name}`}
                                        onCheckedChange={(offered: boolean) => void run(carrier.id, () => api.mutate(setOffered, { carrierId: carrier.id, offered }), 'No se pudo cambiar.')} />
                                    {carrier.offered ? 'Lo ofrezco' : 'No lo ofrezco'}
                                </label>
                            </>}>
                            {!isBase && editing === carrier.id && <OwnDeliveryEditor carrier={carrier} onDone={() => setEditing(null)} />}
                        </CarrierCard>)}
                    {isBase && !list.length && editing !== `new-${kind}` && <p className="text-sm text-muted-foreground">Aún no hay transportistas de este tipo.</p>}
                    {isBase && (editing === `new-${kind}`
                        ? <CarrierEditor kind={kind} onDone={() => setEditing(null)} />
                        : <Button type="button" variant="outline" onClick={() => setEditing(`new-${kind}`)}><Plus className="mr-1 size-4" />{kind === 'COURIER' ? 'Agregar operadora' : kind === 'BUS' ? 'Agregar cooperativa' : 'Agregar entrega propia'}</Button>)}
                </CardContent>
            </Card>;
        })}
    </div>;
}

// ---------- Almacén: origen y peso ----------

function SettingsCard({ settings, cantons }: { settings: Settings; cantons: string[] }) {
    const client = useQueryClient();
    const [canton, setCanton] = useState(settings.originCanton);
    const [weight, setWeight] = useState(kgToLb(settings.defaultPairWeightKg).toFixed(2));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useEffect(() => { setCanton(settings.originCanton); setWeight(kgToLb(settings.defaultPairWeightKg).toFixed(2)); }, [settings]);
    async function save() {
        setMessage(''); setFailure('');
        const kg = parsePairWeightLb(weight);
        if (kg == null) { setFailure(`El peso por par debe estar entre ${PAIR_WEIGHT_LIMITS_LB.min.toFixed(2)} y ${PAIR_WEIGHT_LIMITS_LB.max} lb, con hasta dos decimales.`); return; }
        setBusy(true);
        try {
            await api.mutate(saveSettings, { input: { originProvince: ORIGIN_PROVINCE, originCanton: canton, defaultPairWeightKg: kg } });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            setMessage('Ajustes guardados.');
        } catch (cause) { setFailure(reason(cause, 'No se pudieron guardar los ajustes.')); } finally { setBusy(false); }
    }
    return <Card>
        <CardHeader>
            <CardTitle>Origen y peso</CardTitle>
            <CardDescription>Los talleres envían desde Tungurahua. El peso por par se usa en los productos que no tienen el suyo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid gap-3 @md:grid-cols-3">
                <label className="block text-sm font-medium">Provincia de origen
                    <select value={ORIGIN_PROVINCE} disabled className={`${inputClass} cursor-not-allowed opacity-80`} aria-describedby="origin-province-hint"><option>{ORIGIN_PROVINCE}</option></select>
                    <span id="origin-province-hint" className="mt-1 block text-xs font-normal text-muted-foreground">Fija para todos los talleres.</span>
                </label>
                <label className="block text-sm font-medium">Cantón de origen
                    <select value={canton} onChange={event => setCanton(event.target.value)} className={inputClass}>
                        {cantons.map(item => <option key={item} value={item}>{item}</option>)}
                    </select>
                </label>
                <label className="block text-sm font-medium" htmlFor="pair-weight">Peso por par con caja (lb)
                    <WeightCounter id="pair-weight" valueLb={weight} onChange={setWeight} disabled={busy} />
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">{(() => { const kg = parsePairWeightLb(weight); return kg == null ? 'Hasta dos decimales.' : `Equivale a ${kg.toFixed(2)} kg.`; })()}</span>
                </label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <Button type="button" onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar ajustes'}</Button>
                {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
                {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
            </div>
        </CardContent>
    </Card>;
}

function CommunitySwitch({ enabled }: { enabled: boolean }) {
    const client = useQueryClient();
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    async function change(value: boolean) {
        setBusy(true); setFailure('');
        try {
            await api.mutate(setCommunity, { enabled: value });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            await client.invalidateQueries({ queryKey: ['community-rotation'] });
        } catch (cause) { setFailure(reason(cause, 'No se pudo cambiar el envío comunitario.')); } finally { setBusy(false); }
    }
    return <div className="flex flex-col items-end gap-1" data-community-switch>
        <label className="flex items-center gap-3 rounded-md border px-3 py-2 text-sm font-medium">
            <Switch checked={enabled} disabled={busy} onCheckedChange={(value: boolean) => void change(value)} aria-describedby="community-switch-hint" />
            Envío comunitario {enabled ? 'activado' : 'desactivado'}
        </label>
        <p id="community-switch-hint" className="max-w-xs text-right text-xs text-muted-foreground">Si todos los talleres del carrito lo tienen activado, el comprador paga un solo envío y lo despacha el taller de turno.</p>
        {failure && <p role="alert" className="text-xs text-destructive">{failure}</p>}
    </div>;
}

function RotationCard() {
    const { activeChannel } = useChannel();
    const { data } = useQuery({ queryKey: ['community-rotation', activeChannel?.id], queryFn: () => api.query(rotationQuery) as Promise<Rotation> });
    const rotation = data?.communityShippingRotation;
    if (!rotation) return null;
    const pending = rotation.members.filter(member => !member.servedThisRound).length;
    return <Card data-community-rotation>
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><RotateCw className="size-5 text-muted-foreground" aria-hidden="true" />Turnos del envío comunitario</CardTitle>
            <CardDescription>
                Cada envío comunitario lo consolida un taller adscrito elegido al azar entre los que aún no tuvieron turno en el ciclo.
                Cuando todos lo tuvieron, empieza un ciclo nuevo. Ciclo {rotation.round}: {pending === 1 ? 'falta 1 taller' : `faltan ${pending} talleres`}.
            </CardDescription>
        </CardHeader>
        <CardContent>
            {rotation.members.length
                ? <ul className="flex flex-wrap gap-2 text-xs">{rotation.members.map(member => <li key={member.channelId}
                    className={`rounded-full border px-3 py-1 ${member.servedThisRound ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'bg-background'} ${member.isCurrentChannel ? 'font-semibold' : ''}`}>
                    {member.workshop}{member.isCurrentChannel ? ' (tú)' : ''} · {member.servedThisRound ? 'ya consolidó' : 'pendiente'}
                </li>)}</ul>
                : <p className="text-sm text-muted-foreground">Ningún taller activo tiene el envío comunitario activado.</p>}
        </CardContent>
    </Card>;
}

// ---------- Tablas referenciales y calculadora ----------

function ReferenceTable({ carriers, origin, pairWeightKg }: { carriers: Carrier[]; origin: { province: string; canton: string }; pairWeightKg: number }) {
    const [pairs, setPairs] = useState<number>(REFERENCE_PAIRS[0]);
    const [kind, setKind] = useState<CarrierKind | 'ALL'>('ALL');
    const shown = carriers.filter(carrier => kind === 'ALL' || carrier.kind === kind);
    const weightKg = Math.round(pairs * pairWeightKg * 1000) / 1000;
    const rows = useMemo(() => provinceRateTable(shown, origin, weightKg), [shown, origin, weightKg]);
    return <Card data-reference-table>
        <CardHeader>
            <CardTitle>Costos referenciales por provincia</CardTitle>
            <CardDescription>
                Costo de enviar {pairs === 1 ? '1 par' : `${pairs} pares`} ({lb(weightKg)} · {weightKg} kg) desde {origin.canton} a cada provincia, según el transportista.
                Son tarifas referenciales: confírmalas con la oficina.
            </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
                {REFERENCE_PAIRS.map(option => <button key={option} type="button" aria-pressed={pairs === option} onClick={() => setPairs(option)}
                    className={`rounded-full border px-3 py-1 ${pairs === option ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary'}`}>{option === 1 ? '1 par' : `${option} pares`}</button>)}
                <select value={kind} onChange={event => setKind(event.target.value as CarrierKind | 'ALL')} className="ml-auto h-8 rounded-md border bg-background px-2 text-sm" aria-label="Tipo de transportista">
                    <option value="ALL">Todos los transportistas</option>
                    {CARRIER_KINDS.map(item => <option key={item} value={item}>{CARRIER_KIND_LABELS[item]}</option>)}
                </select>
            </div>
            {shown.length
                ? <div className="max-h-[28rem] overflow-auto rounded-md border">
                    <table className="w-full min-w-[560px] text-sm">
                        <thead className="sticky top-0 bg-muted text-left text-xs">
                            <tr><th className="px-3 py-2">Destino</th><th className="px-3 py-2">Zona</th>{shown.map(carrier => <th key={carrier.id} className="px-3 py-2 text-right">{carrier.name}</th>)}</tr>
                        </thead>
                        <tbody>
                            {rows.map(row => <tr key={row.key} className="border-t">
                                <td className="px-3 py-1.5 font-medium">{row.label}</td>
                                <td className="px-3 py-1.5 text-xs text-muted-foreground">{ZONE_LABELS[row.zone].replace(/ \(.*\)$/, '')}</td>
                                {shown.map(carrier => { const cost = row.costs[carrier.id]; return <td key={carrier.id} className="px-3 py-1.5 text-right tabular-nums">{cost == null ? <span className="text-muted-foreground">—</span> : money(cost)}</td>; })}
                            </tr>)}
                        </tbody>
                    </table>
                </div>
                : <p className="text-sm text-muted-foreground">No hay transportistas de este tipo.</p>}
            <p className="text-xs text-muted-foreground">«—»: el transportista no llega a esa zona.</p>
        </CardContent>
    </Card>;
}

function ShippingCalculator({ carriers, origin, pairWeightKg }: { carriers: Carrier[]; origin: { province: string; canton: string }; pairWeightKg: number }) {
    const [province, setProvince] = useState('pichincha');
    const [city, setCity] = useState('Quito');
    const [mode, setMode] = useState<'pairs' | 'weight'>('pairs');
    const [pairs, setPairs] = useState('1');
    const [weight, setWeight] = useState(kgToLb(pairWeightKg).toFixed(2));
    const zone = shippingZone(origin, { province, city });
    const weightKg = mode === 'pairs'
        ? Math.round(Math.max(1, Math.trunc(Number(pairs)) || 1) * pairWeightKg * 1000) / 1000
        : parsePairWeightLb(weight) ?? 0;
    const results = carriers.map(carrier => ({ carrier, detail: shippingCostDetail(carrier.rates, zone, weightKg) }))
        .sort((a, b) => (a.detail?.total ?? Infinity) - (b.detail?.total ?? Infinity));
    return <Card data-shipping-calculator>
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><Calculator className="size-5 text-muted-foreground" aria-hidden="true" />Calculadora de envío</CardTitle>
            <CardDescription>Así se calcula el costo en el checkout: zona según el destino y peso de los pares.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="grid gap-3 @md:grid-cols-3">
                <label className="block text-sm font-medium">Provincia de entrega
                    <select value={province} onChange={event => setProvince(event.target.value)} className={inputClass}>{PROVINCES.map(item => <option key={item} value={item}>{PROVINCE_LABELS[item]}</option>)}</select>
                </label>
                <label className="block text-sm font-medium">Cantón o ciudad<input value={city} onChange={event => setCity(event.target.value)} className={inputClass} /></label>
                <div className="text-sm font-medium">
                    <div className="flex gap-3">
                        {(['pairs', 'weight'] as const).map(option => <label key={option} className="flex items-center gap-1 font-normal"><input type="radio" name="calculator-mode" checked={mode === option} onChange={() => setMode(option)} />{option === 'pairs' ? 'Por pares' : 'Por peso'}</label>)}
                    </div>
                    {mode === 'pairs'
                        ? <input aria-label="Pares" type="number" min={1} max={50} step={1} value={pairs} onChange={event => setPairs(event.target.value)} className={inputClass} />
                        : <WeightCounter id="calculator-weight" valueLb={weight} onChange={setWeight} />}
                </div>
            </div>
            <p className="text-sm">Zona: <strong>{ZONE_LABELS[zone]}</strong> · Peso: <strong>{lb(weightKg)}</strong> ({weightKg} kg)</p>
            <ul className="divide-y rounded-md border text-sm">
                {results.map(({ carrier, detail }) => <li key={carrier.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span className="flex min-w-0 items-center gap-2"><CarrierLogo carrier={carrier} size="size-7" /><span className="truncate">{carrier.name}</span></span>
                    {detail
                        ? <span className="text-right"><strong className="tabular-nums">{money(detail.total)}</strong>
                            <span className="block text-xs text-muted-foreground">{money(detail.basePrice)} hasta {detail.includedKg} kg{detail.extraKg ? ` + ${detail.extraKg} kg × ${money(detail.extraKgPrice)}` : ''}{detail.days ? ` · ${detail.days}` : ''}</span></span>
                        : <span className="text-xs text-muted-foreground">No llega a esta zona</span>}
                </li>)}
            </ul>
        </CardContent>
    </Card>;
}

function ShippingPage() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data, error, isLoading } = useQuery({ queryKey: ['warehouse-shipping', activeChannel?.id], queryFn: () => api.query(query) as Promise<Data> });

    if (isLoading) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
    if (error || !data) return <p role="alert" className="p-6 text-sm text-destructive">{reason(error, 'No se pudieron cargar los envíos.')}</p>;
    const { isBase, settings, carriers, cantons } = data.warehouseShipping;
    const refresh = () => client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
    const offered = carriers.filter(carrier => isBase ? carrier.active : carrier.offered);
    const origin = { province: ORIGIN_PROVINCE, canton: settings?.originCanton ?? 'Cevallos' };
    const pairWeightKg = settings?.defaultPairWeightKg ?? 1;

    return <div className="mx-auto max-w-5xl space-y-4 p-4">
        <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
                <h1 className="text-2xl font-semibold">{isBase ? 'Transportistas' : 'Envíos'}</h1>
                <p className="max-w-2xl text-sm text-muted-foreground">{isBase
                    ? 'Operadoras de courier, encomiendas en cooperativas de bus y entrega propia, con su logo y sus tarifas por zona y peso. Solo tú los agregas y editas; cada almacén elige cuáles ofrece y el costo de su entrega propia.'
                    : 'Elige los transportistas que ofreces en el checkout. Las tarifas las fija la administración del marketplace; tú solo ajustas el costo de tu entrega propia.'}</p>
            </div>
            {settings && <CommunitySwitch enabled={settings.communityShipping} />}
        </header>
        {settings && <SettingsCard settings={settings} cantons={cantons} />}
        <CarrierSections carriers={carriers} isBase={isBase} onChanged={refresh} />
        <RotationCard />
        <ReferenceTable carriers={offered} origin={origin} pairWeightKg={pairWeightKg} />
        <ShippingCalculator carriers={offered} origin={origin} pairWeightKg={pairWeightKg} />
    </div>;
}

export const shippingRoute: DashboardRouteDefinition = {
    path: '/shipping',
    navMenuItem: { sectionId: 'multivendor', id: 'warehouse-shipping', title: 'Envíos', icon: Truck, requiresPermission: 'ReadSeller' },
    loader: () => ({ breadcrumb: 'Envíos' }),
    component: ShippingPage,
};
