import { api, AssetPickerDialog, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, Switch, Tabs, TabsContent, TabsList, TabsTrigger, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Bus, Calculator, Info, MapPin, Minus, Package, Plus, RotateCw, Scale, Search, Store, Trash2, Trophy, Truck, type LucideIcon } from 'lucide-react';
import { showActionToast, useActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { NumberStepper } from '../../shared/dashboard/number-stepper';
import { maskEcuadorPhone } from '../../shared/ecuador-mobile';
import { cantonsOf } from '../ecuador-places';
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
    TUNGURAHUA_CANTONS,
    validCarrierContacts,
    ZONE_LABELS,
    coverageMatch,
    COURIER_SERVICE_OPTIONS,
    deliveryTimeChoices,
    normalizePlace,
    type CarrierKind,
    type CoverageArea,
    type CarrierRate,
    type ShippingZone,
} from '../shipping-rules';

type Logo = { id: string; preview: string };
type Coverage = CoverageArea & { provinceLabel?: string };
type Carrier = {
    id: string; baseCarrierId: string | null; kind: CarrierKind; logo: Logo | null; name: string; service: string; phone: string; mobilePhone: string; whatsapp: string; email: string; website: string;
    trackingUrl: string; notes: string; active: boolean; offered: boolean; customRates: boolean; rates: CarrierRate[]; coverage: Coverage[] | null;
};
type Settings = { originProvince: string; originCanton: string; defaultPairWeightKg: number; communityShipping: boolean };
type Data = { warehouseShipping: { isBase: boolean; settings: Settings | null; carriers: Carrier[]; baseCarriers: Carrier[]; cantons: string[] } };
type RotationMember = { channelId: string; workshop: string; servedThisRound: boolean; lastTurnAt: string | null; isCurrentChannel: boolean };
type Rotation = { communityShippingRotation: { round: number; members: RotationMember[]; next: RotationMember | null } };

const carrierFields = 'id baseCarrierId kind logo { id preview } name service phone mobilePhone whatsapp email website trackingUrl notes active offered customRates rates { zone includedKg basePrice extraKgPrice days } coverage { province provinceLabel canton price days }';
const query = `query WarehouseShipping { warehouseShipping { isBase cantons settings { originProvince originCanton defaultPairWeightKg communityShipping } carriers { ${carrierFields} } baseCarriers { ${carrierFields} } } }`;
const rotationQuery = `query CommunityShippingRotation { communityShippingRotation { round members { channelId workshop servedThisRound lastTurnAt isCurrentChannel } next { channelId workshop servedThisRound lastTurnAt isCurrentChannel } } }`;
const saveSettings = `mutation SaveWarehouseShippingSettings($input: WarehouseShippingSettingsInput!) { saveWarehouseShippingSettings(input: $input) { isBase } }`;
/** ECOMM-198: productos del canal con su peso por par, para calcular «Por pares» con el peso real. */
const productWeightsQuery = `query ShippingProductWeights { products(options: { take: 200, sort: { name: ASC } }) { items { id name customFields { pesoParKg } } } }`;
type ProductWeight = { id: string; name: string; customFields?: { pesoParKg?: number | null } | null };
const setCommunity = `mutation SetCommunityShipping($enabled: Boolean!) { setCommunityShipping(enabled: $enabled) { isBase } }`;
const setOffered = `mutation SetShippingCarrierOffered($carrierId: ID!, $offered: Boolean!) { setShippingCarrierOffered(carrierId: $carrierId, offered: $offered) { isBase } }`;
const saveOwnRates = `mutation SaveOwnDeliveryRates($carrierId: ID!, $rates: [ShippingCarrierRateInput!]!) { saveOwnDeliveryRates(carrierId: $carrierId, rates: $rates) { isBase } }`;
const saveCoverage = `mutation SaveOwnDeliveryCoverage($carrierId: ID!, $coverage: [ShippingCoverageAreaInput!]!) { saveOwnDeliveryCoverage(carrierId: $carrierId, coverage: $coverage) { isBase } }`;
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
const ORIGIN_KEY = normalizePlace(ORIGIN_PROVINCE);

function CarrierLogo({ carrier, size = 'size-10' }: { carrier: Pick<Carrier, 'logo' | 'kind' | 'name'>; size?: string }) {
    const Icon = KIND_ICONS[carrier.kind] ?? Truck;
    return carrier.logo
        ? <img src={`${carrier.logo.preview}?preset=tiny`} alt={`Logo de ${carrier.name}`} className={`${size} shrink-0 rounded-md border bg-white object-contain p-0.5`} />
        : <span className={`${size} flex shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground`} aria-hidden="true"><Icon className="size-5" /></span>;
}

/** Contador de libras con dos decimales: botones − y + de 0,05 lb y el campo para escribir el valor. */
export function WeightCounter({ id, valueLb, onChange, disabled, ariaLabel }: { id: string; valueLb: string; onChange: (value: string) => void; disabled?: boolean; ariaLabel?: string }) {
    const step = (delta: number) => {
        const current = Number(valueLb.replace(',', '.'));
        const next = Math.min(PAIR_WEIGHT_LIMITS_LB.max, Math.max(PAIR_WEIGHT_LIMITS_LB.min, (Number.isFinite(current) ? current : 0) + delta));
        onChange(next.toFixed(2));
    };
    return <div className="mt-1 flex h-9 items-stretch overflow-hidden rounded-md border bg-background" data-weight-counter>
        <button type="button" className="px-2 hover:bg-muted disabled:opacity-50" onClick={() => step(-PAIR_WEIGHT_LIMITS_LB.step)} disabled={disabled} aria-label="Restar 0,05 lb"><Minus className="size-4" /></button>
        <input id={id} aria-label={ariaLabel} type="number" inputMode="decimal" min={PAIR_WEIGHT_LIMITS_LB.min} max={PAIR_WEIGHT_LIMITS_LB.max} step={0.01} value={valueLb} disabled={disabled}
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

const RATE_FIELD_LABELS = {
    includedKg: 'Peso incluido (kg)',
    basePrice: 'Precio base ($)',
    extraKgPrice: 'Kg adicional ($)',
} as const;

/** ECOMM-203: contadores de cada valor de una zona: paso y tope (la unidad va en el encabezado de la columna). */
const RATE_FIELD_STEPPERS = {
    includedKg: { step: 0.5, max: 100 },
    basePrice: { step: 0.25, max: 1000 },
    extraKgPrice: { step: 0.25, max: 1000 },
} as const;
/** Valor del selector de entrega que abre el campo para escribir otro tiempo. */
const OTHER_DAYS = '__other__';

/**
 * ECOMM-203: tiempo de entrega de una zona: los de la lista o «Otro», que abre un campo para escribirlo. Un tiempo ya
 * guardado que no está en la lista (por ejemplo «2 a 4 días hábiles») aparece como una opción más.
 */
function DeliveryTimeField({ zone, value, disabled, onChange }: { zone: ShippingZone; value: string; disabled: boolean; onChange: (days: string) => void }) {
    const [choices] = useState(() => deliveryTimeChoices(value));
    const listed = choices.includes(value);
    const [other, setOther] = useState(false);
    return <div className="flex min-w-0 flex-col gap-1">
        <select aria-label={`Entrega ${ZONE_LABELS[zone]}`} disabled={disabled} value={other ? OTHER_DAYS : value}
            onChange={event => { const next = event.target.value; if (next === OTHER_DAYS) { setOther(true); onChange(listed ? '' : value); } else { setOther(false); onChange(next); } }}
            className="h-9 w-full min-w-0 rounded-md border bg-background px-2">
            <option value="">Sin indicar</option>
            {choices.map(option => <option key={option} value={option}>{option}</option>)}
            <option value={OTHER_DAYS}>Otro…</option>
        </select>
        {other && <input aria-label={`Otro tiempo de entrega ${ZONE_LABELS[zone]}`} disabled={disabled} value={value} maxLength={60} placeholder="Ej.: 2 a 4 días hábiles"
            onChange={event => onChange(event.target.value)} className="h-9 w-full min-w-0 rounded-md border bg-background px-2" />}
    </div>;
}

function RatesEditor({ zones, onChange }: { zones: ZonesDraft; onChange: (zones: ZonesDraft) => void }) {
    const setZone = (zone: ShippingZone, patch: Partial<ZoneDraft>) => onChange({ ...zones, [zone]: { ...zones[zone], ...patch } });
    return <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Tarifas por zona (distancia desde Tungurahua) y peso</legend>
        <p className="text-xs text-muted-foreground">Precio base hasta el peso incluido, más el valor de cada kg adicional (o fracción). 1 kg = 2,20 lb.</p>
        <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Zona</th><th>Incluye (kg)</th><th>Precio base ($)</th><th>Kg adicional ($)</th><th>Entrega</th></tr></thead>
                <tbody>
                    {SHIPPING_ZONES.map(zone => {
                        const item = zones[zone];
                        return <tr key={zone} className="border-t">
                            <td className="py-2 pr-2 align-top"><label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-4 shrink-0" checked={item.enabled} onChange={event => setZone(zone, { enabled: event.target.checked })} />{ZONE_LABELS[zone]}</label></td>
                            {(['includedKg', 'basePrice', 'extraKgPrice'] as const).map(key => <td key={key} className="py-2 pr-2 align-top">
                                <NumberStepper ariaLabel={`${RATE_FIELD_LABELS[key]} ${ZONE_LABELS[zone]}`} disabled={!item.enabled} value={item[key]} onChange={value => setZone(zone, { [key]: value })}
                                    step={RATE_FIELD_STEPPERS[key].step} min={0} max={RATE_FIELD_STEPPERS[key].max} decimals={2} className="w-32" />
                            </td>)}
                            <td className="py-2 align-top"><DeliveryTimeField zone={zone} value={item.days} disabled={!item.enabled} onChange={days => setZone(zone, { days })} /></td>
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

type CarrierDraft = Omit<Carrier, 'rates' | 'baseCarrierId' | 'id' | 'offered' | 'customRates' | 'coverage'> & { id?: string; zones: ZonesDraft };

function toDraft(kind: CarrierKind, carrier?: Carrier): CarrierDraft {
    return {
        id: carrier?.id, kind: carrier?.kind ?? kind, logo: carrier?.logo ?? null, name: carrier?.name ?? '', service: carrier?.service ?? '', phone: carrier?.phone ?? '',
        mobilePhone: carrier?.mobilePhone ?? '', whatsapp: carrier?.whatsapp ?? '',
        email: carrier?.email ?? '', website: carrier?.website ?? '', trackingUrl: carrier?.trackingUrl ?? '', notes: carrier?.notes ?? '', active: carrier?.active ?? true, zones: toZones(carrier?.rates),
    };
}

function CarrierEditor({ kind, initial, onDone }: { kind: CarrierKind; initial?: Carrier; onDone: () => void }) {
    const client = useQueryClient();
    const [draft, setDraft] = useState(() => toDraft(kind, initial));
    const [picking, setPicking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    useActionToast(failure, setFailure, 'error');
    const set = (patch: Partial<CarrierDraft>) => setDraft(current => ({ ...current, ...patch }));
    // ECOMM-203: el servicio de una operadora se elige de la lista; «Otro» abre el campo para escribirlo.
    const [otherService, setOtherService] = useState(() => Boolean(draft.service.trim()) && !(COURIER_SERVICE_OPTIONS as readonly string[]).includes(draft.service));

    async function save() {
        setFailure('');
        if (!draft.name.trim()) { setFailure('Escribe el nombre del transportista.'); return; }
        if (draft.kind === 'COURIER' && !draft.service.trim()) { setFailure(otherService ? 'Escribe el servicio de la operadora.' : 'Elige el servicio de la operadora.'); return; }
        const contacts = validCarrierContacts(draft, draft.kind);
        if (!contacts.value) { setFailure(contacts.error!); return; }
        const rates = draftRates(draft);
        if (typeof rates === 'string') { setFailure(rates); return; }
        setBusy(true);
        try {
            const { zones: _zones, logo, ...fields } = draft;
            await api.mutate(saveCarrier, { input: { ...fields, logoAssetId: logo?.id ?? null, rates } });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            showActionToast(`${draft.name.trim()} guardado.`, 'success');
            onDone();
        } catch (cause) { setFailure(reason(cause, 'No se pudo guardar el transportista.')); } finally { setBusy(false); }
    }

    const phoneField = (key: 'phone' | 'mobilePhone' | 'whatsapp', label: string, kind: 'mobile' | 'landline', placeholder: string, hint: string) => (
        <label className="block text-sm font-medium">{label}
            <input value={draft[key]} onChange={event => set({ [key]: maskEcuadorPhone(event.target.value, kind) })} className={inputClass} type="tel" inputMode="tel"
                autoComplete="off" placeholder={placeholder} maxLength={kind === 'mobile' ? 12 : 11} />
            <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>
        </label>
    );
    const field = (key: 'name' | 'service' | 'email' | 'website' | 'trackingUrl', label: string, hint?: string) => (
        <label className="block text-sm font-medium">{label}
            <input value={draft[key]} onChange={event => set({ [key]: event.target.value })} className={inputClass} type={key === 'email' ? 'email' : 'text'} />
            {hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}
        </label>
    );
    const serviceField = draft.kind === 'COURIER'
        ? <div className="space-y-2">
            <label className="block text-sm font-medium">Servicio *
                <select value={otherService ? OTHER_DAYS : draft.service} aria-required="true"
                    onChange={event => { if (event.target.value === OTHER_DAYS) { setOtherService(true); set({ service: '' }); } else { setOtherService(false); set({ service: event.target.value }); } }} className={inputClass}>
                    <option value="">Elige el servicio…</option>
                    {COURIER_SERVICE_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
                    <option value={OTHER_DAYS}>Otro…</option>
                </select>
            </label>
            {otherService && <label className="block text-sm font-medium">Otro servicio *
                <input value={draft.service} maxLength={120} onChange={event => set({ service: event.target.value })} className={inputClass} placeholder="Ej.: carga pesada" aria-required="true" />
            </label>}
        </div>
        : field('service', 'Servicio', 'Por ejemplo: retiro en la terminal de destino.');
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
            {serviceField}
            {phoneField('phone', 'Teléfono fijo', 'landline', '03 274 1234', draft.kind === 'COURIER' ? 'Con el código de provincia. Escribe el fijo o el celular.' : 'Con el código de provincia.')}
            {phoneField('mobilePhone', 'Celular', 'mobile', '096 264 6958', '10 dígitos, empieza con 09.')}
            {phoneField('whatsapp', 'WhatsApp (opcional)', 'mobile', '096 264 6958', 'Celular con WhatsApp para coordinar envíos.')}
            {field('email', 'Correo')}
            {field('website', 'Sitio web', 'https://…')}
            {field('trackingUrl', 'Enlace de rastreo', 'https://…; escribe {guia} donde va el número de guía.')}
        </div>
        <label className="block text-sm font-medium">Notas para el comprador y los almacenes
            <textarea value={draft.notes} onChange={event => set({ notes: event.target.value })} rows={2} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" />
        </label>
        <RatesEditor zones={draft.zones} onChange={zones => set({ zones })} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.active} onChange={event => set({ active: event.target.checked })} /> Disponible para los almacenes</label>
        <div className="flex gap-2">
            <Button type="button" onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar transportista'}</Button>
            <Button type="button" variant="outline" onClick={onDone} disabled={busy}>Cancelar</Button>
        </div>
    </div>;
}

function CarrierCard({ carrier, isBase, actions, children }: { carrier: Carrier; isBase: boolean; actions: ReactNode; children?: ReactNode }) {
    const coverage = carrier.coverage ?? [];
    return <div className={`space-y-2 rounded-md border p-4 ${!isBase && !carrier.offered ? 'opacity-70' : ''}`} data-carrier={carrier.id}>
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-3">
                <CarrierLogo carrier={carrier} />
                <div className="min-w-0">
                    <p className="font-semibold">{carrier.name}
                        {isBase && !carrier.active && <span className="ml-2 rounded bg-muted px-2 py-0.5 text-xs font-normal">No disponible</span>}
                        {!isBase && carrier.customRates && !coverage.length && <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-xs font-normal text-primary">Tu costo</span>}
                    </p>
                    {carrier.service && <p className="text-sm text-muted-foreground">{carrier.service}</p>}
                    {(carrier.phone || carrier.mobilePhone || carrier.whatsapp || carrier.email) && <p className="text-xs text-muted-foreground">{[
                        carrier.phone && `Fijo ${carrier.phone}`, carrier.mobilePhone && `Celular ${carrier.mobilePhone}`, carrier.whatsapp && `WhatsApp ${carrier.whatsapp}`, carrier.email,
                    ].filter(Boolean).join(' · ')}</p>}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
        {!(carrier.kind === 'OWN_DELIVERY' && coverage.length) && <RatesSummary rates={carrier.rates} />}
        {carrier.notes && <p className="text-xs text-muted-foreground">{carrier.notes}</p>}
        {children}
    </div>;
}

const KIND_INTROS: Record<CarrierKind, { base: string; seller: string }> = {
    COURIER: { base: 'Operadoras de courier de la lista del marketplace, con sus tarifas por zona y peso.', seller: 'Elige qué operadoras de courier ofreces en el checkout. Sus tarifas las fija la administración del marketplace.' },
    BUS: { base: 'Cooperativas de bus que hacen encomiendas, con sus tarifas. En cada almacén, una cooperativa nueva queda apagada hasta que el almacén la habilita.', seller: 'Habilita las cooperativas de bus, de las que estableció el marketplace, con las que envías. El comprador retira en la terminal. Las cooperativas nuevas aparecen apagadas.' },
    OWN_DELIVERY: { base: 'Entrega propia de cada taller. Cada almacén define a qué destinos llega y su costo.', seller: '' },
};

/** ECOMM-150: los transportistas de un tipo (una pestaña). El superadministrador los edita; el almacén elige cuáles ofrece. */
function CarrierKindSection({ kind, carriers, isBase, onChanged }: { kind: CarrierKind; carriers: Carrier[]; isBase: boolean; onChanged: () => Promise<unknown> }) {
    const [editing, setEditing] = useState<string | null>(null);
    const [busy, setBusy] = useState('');
    const [deletingCarrier, setDeletingCarrier] = useState<Carrier | null>(null);
    // ECOMM-203: búsqueda por nombre en operadoras de courier y cooperativas de bus.
    const [search, setSearch] = useState('');
    const list = carriers.filter(carrier => carrier.kind === kind);
    const term = normalizePlace(search);
    const shown = term ? list.filter(carrier => normalizePlace(carrier.name).includes(term) || carrier.id === editing) : list;
    const searchable = kind !== 'OWN_DELIVERY' && list.length > 0;
    async function run(key: string, action: () => Promise<unknown>, success: string, fallback: string) {
        setBusy(key);
        try { await action(); await onChanged(); showActionToast(success, 'success'); } catch (cause) { showActionToast(reason(cause, fallback), 'error'); } finally { setBusy(''); }
    }
    const Icon = KIND_ICONS[kind];
    return <Card data-carrier-kind={kind}>
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><Icon className="size-5 text-muted-foreground" aria-hidden="true" />{CARRIER_KIND_LABELS[kind]}</CardTitle>
            <CardDescription>{isBase ? KIND_INTROS[kind].base : KIND_INTROS[kind].seller || KIND_HINTS[kind]}</CardDescription>
            {/* ECOMM-198: cuántas habilitó el almacén, en texto (no solo con el interruptor). */}
            {!isBase && list.length > 0 && <p className="text-sm font-medium" data-enabled-count>Habilitaste {list.filter(carrier => carrier.offered).length} de {list.length}</p>}
        </CardHeader>
        <CardContent className="space-y-3">
            {searchable && <div className="flex flex-wrap items-center gap-2" data-carrier-search>
                <label className="relative block min-w-0 flex-1 basis-64 text-sm">
                    <span className="sr-only">{kind === 'BUS' ? 'Buscar cooperativa por nombre' : 'Buscar operadora por nombre'}</span>
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={kind === 'BUS' ? 'Buscar cooperativa…' : 'Buscar operadora…'}
                        className="h-9 w-full rounded-md border bg-background pl-9 pr-3" />
                </label>
                <p className="text-sm text-muted-foreground" aria-live="polite">{term ? `${shown.length} de ${list.length}` : `${list.length} en total`}</p>
            </div>}
            {term && !shown.length && <p className="text-sm text-muted-foreground">Ninguna {kind === 'BUS' ? 'cooperativa' : 'operadora'} coincide con «{search.trim()}». <Button type="button" variant="link" className="h-auto p-0" onClick={() => setSearch('')}>Ver todas</Button></p>}
            {shown.map(carrier => isBase && editing === carrier.id
                ? <CarrierEditor key={carrier.id} kind={kind} initial={carrier} onDone={() => setEditing(null)} />
                : <CarrierCard key={carrier.id} carrier={carrier} isBase={isBase} actions={isBase
                    ? <>
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(carrier.id)}>Editar</Button>
                        <Button type="button" variant="destructive" size="sm" disabled={busy === carrier.id} onClick={() => setDeletingCarrier(carrier)}>Eliminar</Button>
                    </>
                    : <label className="flex items-center gap-2 text-sm">
                        <Switch checked={carrier.offered} disabled={busy === carrier.id} aria-label={`Ofrecer ${carrier.name}`}
                            onCheckedChange={(offered: boolean) => void run(carrier.id, () => api.mutate(setOffered, { carrierId: carrier.id, offered }), offered ? `Ahora ofreces ${carrier.name}.` : `Ya no ofreces ${carrier.name}.`, 'No se pudo cambiar.')} />
                        {kind === 'BUS' ? (carrier.offered ? 'Habilitada' : 'No habilitada') : (carrier.offered ? 'Lo ofrezco' : 'No lo ofrezco')}
                    </label>} />)}
            {!list.length && editing !== `new-${kind}` && <p className="text-sm text-muted-foreground">{isBase ? 'Aún no hay transportistas de este tipo.' : 'La administración del marketplace aún no agregó transportistas de este tipo.'}</p>}
            {isBase && (editing === `new-${kind}`
                ? <CarrierEditor kind={kind} onDone={() => setEditing(null)} />
                : <Button type="button" variant="outline" onClick={() => setEditing(`new-${kind}`)}><Plus className="mr-1 size-4" />{kind === 'COURIER' ? 'Agregar operadora' : kind === 'BUS' ? 'Agregar cooperativa' : 'Agregar entrega propia'}</Button>)}
        </CardContent>
        <ConfirmDialog
            open={Boolean(deletingCarrier)}
            onOpenChange={open => { if (!open) setDeletingCarrier(null); }}
            title={deletingCarrier ? `Eliminar ${deletingCarrier.name}` : 'Eliminar transportista'}
            description="Los almacenes dejarán de ofrecer este transportista."
            confirmLabel={busy ? 'Eliminando…' : 'Eliminar'}
            variant="destructive"
            busy={Boolean(busy)}
            onConfirm={async () => {
                if (!deletingCarrier) return;
                const target = deletingCarrier;
                await run(target.id, () => api.mutate(deleteCarrier, { id: target.id }), `${target.name} eliminado.`, 'No se pudo eliminar.');
                setDeletingCarrier(null);
            }}
        />
    </Card>;
}

// ---------- Entrega propia: cobertura ----------

type CoverageDraft = { key: number; province: string; canton: string; price: string; free: boolean; days: string };
let draftKey = 0;
const toCoverageDraft = (area: Coverage): CoverageDraft => ({ key: ++draftKey, province: area.province, canton: area.canton ?? '', price: area.price ? (area.price / 100).toFixed(2) : '', free: area.price === 0, days: area.days });

/** Borrador a cobertura; devuelve un mensaje si falta algo. El servidor repite la validación. */
export function draftCoverage(rows: Array<Omit<CoverageDraft, 'key'>>): CoverageArea[] | string {
    const result: CoverageArea[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
        const place = row.canton ? `${row.canton} (${PROVINCE_LABELS[row.province] ?? row.province})` : `Toda la provincia de ${PROVINCE_LABELS[row.province] ?? row.province}`;
        const key = `${row.province}|${row.canton || '*'}`;
        if (seen.has(key)) return `${place} está repetido.`;
        seen.add(key);
        const cents = row.free ? 0 : Math.round(Number(row.price.replace(',', '.')) * 100);
        if (!row.free && (!row.price.trim() || !Number.isFinite(cents) || cents < 0 || cents > 100000)) return `Escribe el costo de ${place} (hasta $1000) o márcalo como gratis.`;
        result.push({ province: row.province, canton: row.canton || null, price: cents, days: row.days.trim() });
    }
    return result;
}

function CoverageSummary({ coverage }: { coverage: Coverage[] }) {
    return <ul className="grid gap-1 text-sm @md:grid-cols-2" data-coverage-summary>
        {coverage.map(area => <li key={`${area.province}-${area.canton ?? '*'}`} className="flex items-center gap-2">
            <MapPin className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span><strong>{area.canton ?? `Toda ${area.provinceLabel ?? PROVINCE_LABELS[area.province]}`}</strong>{area.canton ? ` (${area.provinceLabel ?? PROVINCE_LABELS[area.province]})` : ''}: {area.price === 0 ? <span className="font-medium text-emerald-700 dark:text-emerald-400">Gratis</span> : money(area.price)}{area.days ? ` · ${area.days}` : ''}</span>
        </li>)}
    </ul>;
}

function CoverageEditor({ carrier, defaultProvince, defaultCanton, onDone }: { carrier: Carrier; defaultProvince: string; defaultCanton: string; onDone: () => void }) {
    const client = useQueryClient();
    const [rows, setRows] = useState<CoverageDraft[]>(() => (carrier.coverage?.length ? carrier.coverage.map(toCoverageDraft) : [{ key: ++draftKey, province: defaultProvince, canton: defaultCanton, price: '', free: true, days: 'El mismo día' }]));
    const [busy, setBusy] = useState(false);
    const set = (key: number, patch: Partial<CoverageDraft>) => setRows(current => current.map(row => (row.key === key ? { ...row, ...patch } : row)));
    async function save(next: CoverageArea[] | string) {
        if (typeof next === 'string') { showActionToast(next, 'error'); return; }
        setBusy(true);
        try {
            await api.mutate(saveCoverage, { carrierId: carrier.id, coverage: next });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            showActionToast(next.length ? `Cobertura guardada: ${next.length === 1 ? '1 destino' : `${next.length} destinos`}.` : 'Sin destinos: la entrega propia usa la tarifa por zona.', 'success');
            onDone();
        } catch (cause) { showActionToast(reason(cause, 'No se pudo guardar la cobertura.'), 'error'); } finally { setBusy(false); }
    }
    return <div className="space-y-3 rounded-md border bg-muted/30 p-3" data-coverage-editor>
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1">Provincia</th><th>Cantón</th><th>Costo ($)</th><th>Entrega</th><th /></tr></thead>
                <tbody>
                    {rows.map(row => <tr key={row.key} className="border-t">
                        <td className="py-2 pr-2"><select aria-label="Provincia" value={row.province} onChange={event => set(row.key, { province: event.target.value, canton: '' })} className="h-9 w-44 rounded-md border bg-background px-2">
                            {PROVINCES.map(item => <option key={item} value={item}>{PROVINCE_LABELS[item]}</option>)}
                        </select></td>
                        <td className="pr-2"><select aria-label="Cantón" value={row.canton} onChange={event => set(row.key, { canton: event.target.value })} className="h-9 w-48 rounded-md border bg-background px-2">
                            <option value="">Toda la provincia</option>
                            {cantonsOf(row.province).map(item => <option key={item} value={item}>{item}</option>)}
                        </select></td>
                        <td className="pr-2"><div className="flex items-center gap-2">
                            <input aria-label="Costo" inputMode="decimal" disabled={row.free} value={row.free ? '' : row.price} placeholder={row.free ? 'Gratis' : '0,00'} onChange={event => set(row.key, { price: event.target.value })} className="h-9 w-20 rounded-md border bg-background px-2 disabled:opacity-60" />
                            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={row.free} onChange={event => set(row.key, { free: event.target.checked })} />Gratis</label>
                        </div></td>
                        {/* ECOMM-198: el tiempo de entrega se elige de una lista (antes, texto libre). */}
                        <td className="pr-2"><select aria-label="Tiempo de entrega" value={row.days} onChange={event => set(row.key, { days: event.target.value })} className="h-9 w-36 rounded-md border bg-background px-2" data-delivery-time>
                            {!row.days && <option value="">Sin indicar</option>}
                            {deliveryTimeChoices(row.days).map(option => <option key={option} value={option}>{option}</option>)}
                        </select></td>
                        <td><Button type="button" variant="ghost" size="icon" aria-label="Quitar destino" onClick={() => setRows(current => current.filter(item => item.key !== row.key))}><Trash2 className="size-4" /></Button></td>
                    </tr>)}
                </tbody>
            </table>
        </div>
        {!rows.length && <p className="text-sm text-muted-foreground">Sin destinos, la entrega propia usa la tarifa por zona de la lista.</p>}
        <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRows(current => [...current, { key: ++draftKey, province: current.at(-1)?.province ?? defaultProvince, canton: '', price: '', free: false, days: '1 a 2 días' }])}><Plus className="mr-1 size-4" />Agregar destino</Button>
            <Button type="button" size="sm" disabled={busy} onClick={() => void save(draftCoverage(rows))}>{busy ? 'Guardando…' : 'Guardar cobertura'}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onDone}>Cancelar</Button>
        </div>
    </div>;
}

/** ECOMM-150: entrega propia del almacén: si la ofrece y a qué provincias o cantones llega, con su costo o gratis. */
function OwnDeliveryTab({ carriers, settings, onChanged }: { carriers: Carrier[]; settings: Settings; onChanged: () => Promise<unknown> }) {
    const client = useQueryClient();
    const [editing, setEditing] = useState<string | null>(null);
    const [busy, setBusy] = useState('');
    const own = carriers.filter(carrier => carrier.kind === 'OWN_DELIVERY');
    async function run(key: string, action: () => Promise<unknown>, success: string, fallback: string) {
        setBusy(key);
        try { await action(); await onChanged(); showActionToast(success, 'success'); } catch (cause) { showActionToast(reason(cause, fallback), 'error'); } finally { setBusy(''); }
    }
    return <Card data-own-delivery>
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><Store className="size-5 text-muted-foreground" aria-hidden="true" />Entrega propia del taller</CardTitle>
            <CardDescription>Define a qué provincias o cantones entregas por tus medios y cuánto cuesta, o márcalo como gratis. En el checkout solo se ofrece en esos destinos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
            {own.map(carrier => <CarrierCard key={carrier.id} carrier={carrier} isBase={false} actions={<>
                {carrier.offered && editing !== carrier.id && <Button type="button" variant="outline" size="sm" onClick={() => setEditing(carrier.id)}>{carrier.coverage?.length ? 'Editar destinos' : 'Definir destinos'}</Button>}
                <label className="flex items-center gap-2 text-sm">
                    <Switch checked={carrier.offered} disabled={busy === carrier.id} aria-label={`Ofrecer ${carrier.name}`}
                        onCheckedChange={(offered: boolean) => void run(carrier.id, () => api.mutate(setOffered, { carrierId: carrier.id, offered }), offered ? 'Ofreces tu entrega propia.' : 'Ya no ofreces tu entrega propia.', 'No se pudo cambiar.')} />
                    {carrier.offered ? 'La ofrezco' : 'No la ofrezco'}
                </label>
            </>}>
                {editing === carrier.id
                    ? <CoverageEditor carrier={carrier} defaultProvince={ORIGIN_KEY} defaultCanton={settings.originCanton} onDone={() => setEditing(null)} />
                    : carrier.coverage?.length
                        ? <CoverageSummary coverage={carrier.coverage} />
                        : <p className="text-sm text-muted-foreground">Aún no defines destinos: se cobra la tarifa por zona{carrier.customRates ? ' que ajustaste' : ' de la lista'}.
                            {carrier.customRates && <Button type="button" variant="link" size="sm" disabled={busy === carrier.id} onClick={() => void run(carrier.id, async () => { await api.mutate(saveOwnRates, { carrierId: carrier.id, rates: [] }); await client.invalidateQueries({ queryKey: ['warehouse-shipping'] }); }, 'Vuelves al costo de la lista.', 'No se pudo cambiar.')}>Usar el costo de la lista</Button>}
                        </p>}
            </CarrierCard>)}
            {!own.length && <p className="text-sm text-muted-foreground">La administración del marketplace aún no habilitó la entrega propia.</p>}
        </CardContent>
    </Card>;
}

// ---------- Envío comunitario: interruptor y turno ----------

/** Información del turno rotativo: aparece al pasar el cursor o al enfocar el icono. */
function RotationInfo({ round, pending }: { round: number; pending: number }) {
    return <span className="group relative inline-flex">
        <button type="button" className="rounded-full p-1 text-muted-foreground hover:text-foreground focus-visible:outline-2" aria-describedby="rotation-help" aria-label="Cómo funciona el turno rotativo">
            <Info className="size-4" aria-hidden="true" />
        </button>
        <span id="rotation-help" role="tooltip" className="pointer-events-none invisible absolute right-0 top-full z-30 mt-2 w-72 rounded-md border bg-popover p-3 text-left text-xs font-normal text-popover-foreground opacity-0 shadow-md transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100" data-rotation-help>
            <strong className="mb-1 flex items-center gap-1"><RotateCw className="size-3.5" aria-hidden="true" />Turno rotativo del envío comunitario</strong>
            Si dos o más talleres del carrito tienen el envío comunitario activado, el comprador paga un solo envío para ellos; los demás envían por separado. Lo consolida y despacha el taller de turno: cada pedido lo toma el siguiente taller adscrito que aún no tuvo turno en el ciclo. Cuando todos lo tuvieron, empieza un ciclo nuevo.
            <span className="mt-1 block text-muted-foreground">Ciclo {round}: {pending === 1 ? 'falta 1 taller' : `faltan ${pending} talleres`}.</span>
        </span>
    </span>;
}

function CommunityHeader({ enabled }: { enabled: boolean | null }) {
    const client = useQueryClient();
    const { activeChannel } = useChannel();
    const { data } = useQuery({ queryKey: ['community-rotation', activeChannel?.id], queryFn: () => api.query(rotationQuery) as Promise<Rotation> });
    const rotation = data?.communityShippingRotation;
    const [busy, setBusy] = useState(false);
    async function change(value: boolean) {
        setBusy(true);
        try {
            await api.mutate(setCommunity, { enabled: value });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            await client.invalidateQueries({ queryKey: ['community-rotation'] });
            showActionToast(value ? 'Envío comunitario activado.' : 'Envío comunitario desactivado.', 'success');
        } catch (cause) { showActionToast(reason(cause, 'No se pudo cambiar el envío comunitario.'), 'error'); } finally { setBusy(false); }
    }
    const next = rotation?.next;
    const pending = rotation ? rotation.members.filter(member => !member.servedThisRound).length || rotation.members.length : 0;
    return <div className="flex flex-col items-end gap-2" data-community-switch>
        <div className="flex flex-wrap items-center justify-end gap-2 rounded-md border px-3 py-2 text-sm font-medium">
            {enabled != null && <label className="flex items-center gap-3">
                <Switch checked={enabled} disabled={busy} onCheckedChange={(value: boolean) => void change(value)} />
                Envío comunitario {enabled ? 'activado' : 'desactivado'}
            </label>}
            {enabled == null && <span>Envío comunitario</span>}
            {rotation && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${next?.isCurrentChannel ? 'bg-primary text-primary-foreground' : 'bg-muted'}`} data-next-turn>
                {next ? `Siguiente turno: ${next.workshop}${next.isCurrentChannel ? ' (tú)' : ''}` : 'Sin talleres adscritos'}
            </span>}
            {rotation && <RotationInfo round={rotation.round} pending={pending} />}
        </div>
    </div>;
}

// ---------- Calculadora y costos referenciales ----------

type Place = { province: string; canton: string };

function PlaceSelect({ id, label, value, onChange, provinces = PROVINCES }: { id: string; label: string; value: Place; onChange: (value: Place) => void; provinces?: string[] }) {
    const cantons = cantonsOf(value.province);
    return <fieldset className="grid gap-2 @md:grid-cols-2" data-place={id}>
        <legend className="mb-1 text-sm font-semibold">{label}</legend>
        <label className="block text-sm">Provincia
            <select value={value.province} onChange={event => onChange({ province: event.target.value, canton: cantonsOf(event.target.value)[0] ?? '' })} className={inputClass}>
                {provinces.map(item => <option key={item} value={item}>{PROVINCE_LABELS[item]}</option>)}
            </select>
        </label>
        <label className="block text-sm">Cantón
            <select value={value.canton} onChange={event => onChange({ ...value, canton: event.target.value })} className={inputClass}>
                {cantons.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
        </label>
    </fieldset>;
}

/** Costo de un transportista hacia un destino: la cobertura de la entrega propia o la tarifa por zona y peso. */
function quoteFor(carrier: Carrier, origin: Place, destination: Place, weightKg: number) {
    const zone = shippingZone({ province: origin.province, canton: origin.canton }, { province: destination.province, city: destination.canton });
    if (carrier.kind === 'OWN_DELIVERY' && carrier.coverage?.length) {
        const area = coverageMatch(carrier.coverage, { province: destination.province, city: destination.canton });
        return area ? { total: area.price, days: area.days, detail: area.canton ? `Entrega propia en ${area.canton}` : `Entrega propia en toda la provincia` } : null;
    }
    const detail = shippingCostDetail(carrier.rates, zone, weightKg);
    return detail ? { total: detail.total, days: detail.days, detail: `${money(detail.basePrice)} hasta ${detail.includedKg} kg${detail.extraKg ? ` + ${detail.extraKg} kg × ${money(detail.extraKgPrice)}` : ''}` } : null;
}

type CalculatorMode = 'pairs' | 'weight';
const MODE_OPTIONS: Array<{ value: CalculatorMode; label: string; icon: LucideIcon }> = [
    { value: 'pairs', label: 'Pares de un producto', icon: Package },
    { value: 'weight', label: 'Peso total', icon: Scale },
];

/** Peso de un producto, solo si es válido (los productos anteriores pueden no tenerlo). */
export const productPairWeight = (product: ProductWeight | undefined) => {
    const kg = product?.customFields?.pesoParKg;
    return typeof kg === 'number' && kg > 0 ? kg : null;
};

/** Selector del cantón de Tungurahua desde el que envía el almacén; se guarda al cambiar. */
function OriginCantonSelect({ settings, cantons }: { settings: Settings; cantons: string[] }) {
    const client = useQueryClient();
    const [canton, setCanton] = useState(settings.originCanton);
    const [busy, setBusy] = useState(false);
    useEffect(() => { setCanton(settings.originCanton); }, [settings.originCanton]);
    async function change(next: string) {
        const previous = canton;
        setCanton(next);
        setBusy(true);
        try {
            await api.mutate(saveSettings, { input: { originProvince: ORIGIN_PROVINCE, originCanton: next } });
            await client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
            showActionToast(`Ahora envías desde ${next}.`, 'success');
        } catch (cause) {
            setCanton(previous);
            showActionToast(reason(cause, 'No se pudo guardar el cantón de origen.'), 'error');
        } finally { setBusy(false); }
    }
    return <label className="block text-sm font-medium" data-origin-canton>Envías desde
        <select value={canton} onChange={event => void change(event.target.value)} aria-busy={busy || undefined} aria-describedby="origin-canton-hint" className={inputClass}>
            {cantons.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
        <span id="origin-canton-hint" className="mt-1 block text-xs font-normal text-muted-foreground">{busy ? 'Guardando…' : `${ORIGIN_PROVINCE}. Se guarda al elegirlo y lo usa el checkout.`}</span>
    </label>;
}

/**
 * ECOMM-198: calculadora en dos columnas: qué se envía y a dónde (izquierda) y transportistas del más barato al más caro
 * (derecha). «Por pares» usa el peso del producto elegido; el origen del almacén se cambia aquí mismo.
 */
function ShippingCalculator({ carriers, origin, originControl, products, mode, onMode, productId, onProduct, pairWeightKg, weightOnly = false }: {
    carriers: Carrier[]; origin: Place; originControl: ReactNode; products: ProductWeight[]; mode: CalculatorMode; onMode: (mode: CalculatorMode) => void;
    productId: string; onProduct: (id: string) => void; pairWeightKg: number | null;
    /** ECOMM-203: el superadministrador no ve los productos de los almacenes: solo calcula por peso. */
    weightOnly?: boolean;
}) {
    const [destination, setDestination] = useState<Place>({ province: 'pichincha', canton: 'Quito' });
    const [pairs, setPairs] = useState('1');
    const [weight, setWeight] = useState('2.20');
    const zone = shippingZone({ province: origin.province, canton: origin.canton }, { province: destination.province, city: destination.canton });
    const pairCount = Math.min(50, Math.max(1, Math.trunc(Number(pairs)) || 1));
    const weightKg = mode === 'pairs' && !weightOnly
        ? (pairWeightKg == null ? 0 : Math.round(pairCount * pairWeightKg * 1000) / 1000)
        : parsePairWeightLb(weight) ?? 0;
    const ready = weightKg > 0;
    const results = carriers.map(carrier => ({ carrier, quote: ready ? quoteFor(carrier, origin, destination, weightKg) : null }))
        .sort((a, b) => (a.quote?.total ?? Infinity) - (b.quote?.total ?? Infinity));
    const best = results[0]?.quote ? results[0] : null;
    const weighted = products.filter(product => productPairWeight(product) != null);
    return <Card data-shipping-calculator>
        <CardHeader>
            <CardTitle className="flex items-center gap-2"><Calculator className="size-5 text-muted-foreground" aria-hidden="true" />Calculadora de envío</CardTitle>
            <CardDescription>Así se calcula el costo en el checkout: la zona entre tu origen y el destino, y el peso del paquete.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="space-y-5" data-calculator-inputs>
                <section className="space-y-3" aria-labelledby="calculator-route">
                    <h3 id="calculator-route" className="text-sm font-semibold">1. Ruta</h3>
                    {originControl}
                    <PlaceSelect id="destination" label="Destino" value={destination} onChange={setDestination} />
                </section>
                <section className="space-y-3" aria-labelledby="calculator-package">
                    <h3 id="calculator-package" className="text-sm font-semibold">2. {weightOnly ? 'Peso' : 'Paquete'}</h3>
                    {!weightOnly && <div role="radiogroup" aria-label="Cómo calcular el peso" className="grid grid-cols-2 gap-2">
                        {MODE_OPTIONS.map(option => <label key={option.value} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring ${mode === option.value ? 'border-primary bg-primary/5 font-medium' : 'hover:bg-muted/50'}`}>
                            <input type="radio" name="calculator-mode" className="sr-only" checked={mode === option.value} onChange={() => onMode(option.value)} />
                            <option.icon className="size-4 shrink-0" aria-hidden="true" />{option.label}
                        </label>)}
                    </div>}
                    {mode === 'pairs' && !weightOnly
                        ? weighted.length
                            ? <div className="grid gap-3 @md:grid-cols-[minmax(0,1fr)_7rem]">
                                <label className="block text-sm">Producto
                                    <select value={productId} onChange={event => onProduct(event.target.value)} className={inputClass} data-calculator-product>
                                        {weighted.map(product => <option key={product.id} value={product.id}>{product.name} · {productPairWeight(product)!.toFixed(2)} kg</option>)}
                                    </select>
                                </label>
                                <label className="block text-sm">Pares
                                    <input type="number" min={1} max={50} step={1} value={pairs} onChange={event => setPairs(event.target.value)} className={inputClass} />
                                </label>
                            </div>
                            : <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">Tus productos aún no tienen peso. Indícalo en el bloque «Peso» de la ficha del producto, o calcula con «Peso total».</p>
                        : <label className="block text-sm" htmlFor="calculator-weight">Peso total del paquete (lb)
                            <WeightCounter id="calculator-weight" ariaLabel="Peso del envío en libras" valueLb={weight} onChange={setWeight} />
                        </label>}
                </section>
            </div>
            <section className="min-w-0 space-y-3" aria-labelledby="calculator-results" aria-live="polite" data-calculator-results>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 id="calculator-results" className="text-sm font-semibold">3. Costo por transportista</h3>
                    <p className="text-xs text-muted-foreground">Zona <strong className="text-foreground">{ZONE_LABELS[zone]}</strong>{ready ? <> · <strong className="text-foreground">{lb(weightKg)}</strong> ({weightKg} kg)</> : null}</p>
                </div>
                {best && <div className="rounded-lg border border-primary/40 bg-primary/5 p-4" data-calculator-best>
                    <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-primary"><Trophy className="size-3.5" aria-hidden="true" />Más económico</p>
                    <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2"><CarrierLogo carrier={best.carrier} size="size-9" /><span className="truncate font-medium">{best.carrier.name}</span></span>
                        <strong className="text-3xl font-semibold tabular-nums">{best.quote!.total === 0 ? 'Gratis' : money(best.quote!.total)}</strong>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{best.quote!.detail}{best.quote!.days ? ` · ${best.quote!.days}` : ''}</p>
                </div>}
                <ul className="divide-y rounded-md border text-sm">
                    {results.slice(best ? 1 : 0).map(({ carrier, quote }) => <li key={carrier.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <span className="flex min-w-0 items-center gap-2"><CarrierLogo carrier={carrier} size="size-7" /><span className="truncate">{carrier.name}</span></span>
                        {quote
                            ? <span className="text-right"><strong className="tabular-nums">{quote.total === 0 ? 'Gratis' : money(quote.total)}</strong>
                                <span className="block text-xs text-muted-foreground">{quote.detail}{quote.days ? ` · ${quote.days}` : ''}</span></span>
                            : <span className="text-xs text-muted-foreground">{ready ? 'No llega a este destino' : 'Indica el paquete'}</span>}
                    </li>)}
                    {!results.length && <li className="px-3 py-2 text-muted-foreground">No ofreces transportistas todavía. Habilítalos en sus pestañas.</li>}
                </ul>
            </section>
        </CardContent>
    </Card>;
}

/**
 * ECOMM-203: origen del superadministrador: siempre Tungurahua (de ahí salen todos los envíos); solo elige el cantón.
 * No se guarda: es para calcular.
 */
function BaseOriginSelect({ value, onChange }: { value: Place; onChange: (value: Place) => void }) {
    return <fieldset className="grid gap-2 @md:grid-cols-2" data-place="origin">
        <legend className="mb-1 text-sm font-semibold">Origen</legend>
        <div className="text-sm">Provincia
            <p className="mt-1 flex h-9 items-center rounded-md border border-dashed px-3 text-muted-foreground">{ORIGIN_PROVINCE}</p>
        </div>
        <label className="block text-sm">Cantón
            <select value={value.canton} onChange={event => onChange({ province: ORIGIN_KEY, canton: event.target.value })} className={inputClass}>
                {TUNGURAHUA_CANTONS.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
        </label>
    </fieldset>;
}

/** ECOMM-198: pestaña Calculadora: origen, producto elegido y tabla referencial comparten el mismo peso por par. */
function CalculatorTab({ carriers, settings, cantons, isBase }: { carriers: Carrier[]; settings: Settings | null; cantons: string[]; isBase: boolean }) {
    // ECOMM-203: el superadministrador no consulta productos (los del canal base son restos de versiones anteriores).
    const { data } = useQuery({ queryKey: ['shipping-product-weights'], enabled: !isBase, queryFn: () => api.query(productWeightsQuery) as Promise<{ products: { items: ProductWeight[] } }> });
    const products = data?.products.items ?? [];
    const weighted = products.filter(product => productPairWeight(product) != null);
    const [mode, setMode] = useState<CalculatorMode>(isBase ? 'weight' : 'pairs');
    const [productId, setProductId] = useState('');
    const [baseOrigin, setBaseOrigin] = useState<Place>({ province: ORIGIN_KEY, canton: 'Cevallos' });
    const product = weighted.find(item => item.id === productId) ?? weighted[0];
    const pairWeightKg = productPairWeight(product);
    // El superadministrador no tiene almacén: elige el cantón de Tungurahua sin guardarlo (ECOMM-203: antes, cualquier provincia).
    const origin: Place = settings ? { province: ORIGIN_KEY, canton: settings.originCanton } : baseOrigin;
    const originControl = settings ? <OriginCantonSelect settings={settings} cantons={cantons} /> : <BaseOriginSelect value={baseOrigin} onChange={setBaseOrigin} />;
    return <div className="space-y-4">
        <ShippingCalculator carriers={carriers} origin={origin} originControl={originControl} products={products} mode={mode} onMode={setMode}
            productId={product?.id ?? ''} onProduct={setProductId} pairWeightKg={pairWeightKg} weightOnly={isBase} />
        <ReferenceTable carriers={carriers} origin={origin} pairWeightKg={pairWeightKg ?? settings?.defaultPairWeightKg ?? 1} productName={pairWeightKg != null ? product?.name ?? null : null} />
    </div>;
}

function ReferenceTable({ carriers, origin, pairWeightKg, productName }: { carriers: Carrier[]; origin: Place; pairWeightKg: number; productName: string | null }) {
    const [pairs, setPairs] = useState<number>(REFERENCE_PAIRS[0]);
    const [kind, setKind] = useState<CarrierKind | 'ALL'>('ALL');
    // La entrega propia con destinos no tiene tarifa por zona: no entra en la tabla.
    const shown = carriers.filter(carrier => (kind === 'ALL' || carrier.kind === kind) && !(carrier.kind === 'OWN_DELIVERY' && carrier.coverage?.length));
    const weightKg = Math.round(pairs * pairWeightKg * 1000) / 1000;
    const from = { province: PROVINCE_LABELS[origin.province] ?? origin.province, canton: origin.canton };
    const rows = useMemo(() => provinceRateTable(shown, from, weightKg), [shown, from.province, from.canton, weightKg]);
    return <Card data-reference-table>
        <CardHeader>
            <CardTitle>Costos referenciales por provincia</CardTitle>
            <CardDescription>
                Costo de enviar {pairs === 1 ? '1 par' : `${pairs} pares`}{productName ? ` de ${productName}` : ''} ({lb(weightKg)} · {weightKg} kg) desde {origin.canton} a cada provincia, según el transportista.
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
                ? <div tabIndex={0} role="region" aria-label="Costos referenciales por provincia" className="max-h-[28rem] overflow-auto rounded-md border">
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
                : <p className="text-sm text-muted-foreground">No hay transportistas de este tipo con tarifa por zona.</p>}
            <p className="text-xs text-muted-foreground">«—»: el transportista no llega a esa zona.</p>
        </CardContent>
    </Card>;
}

// ---------- Página ----------

type ShippingTab = 'calculator' | 'courier' | 'bus' | 'own';
const TAB_LABELS: Record<ShippingTab, string> = { calculator: 'Calculadora', courier: 'Operadoras courier', bus: 'Cooperativas de bus', own: 'Entrega propia' };
/** ECOMM-198: rótulos cortos para que las cuatro pestañas quepan en una fila en el celular. */
const TAB_SHORT: Record<ShippingTab, string> = { calculator: 'Calcular', courier: 'Courier', bus: 'Bus', own: 'Propia' };
const TAB_ICONS: Record<ShippingTab, LucideIcon> = { calculator: Calculator, courier: Truck, bus: Bus, own: Store };

/**
 * ECOMM-150: Envíos por pestañas. Calculadora (origen y destino por provincia y cantón, peso, y la tabla referencial),
 * operadoras courier, cooperativas de bus y entrega propia (cobertura con costo o gratis). El turno comunitario se ve en el
 * interruptor del encabezado.
 */
function ShippingPage() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data, error, isLoading } = useQuery({ queryKey: ['warehouse-shipping', activeChannel?.id], queryFn: () => api.query(query) as Promise<Data> });
    const [tab, setTab] = useState<ShippingTab>('calculator');
    const settings = data?.warehouseShipping.settings ?? null;

    if (isLoading) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
    if (error || !data) return <p role="alert" className="p-6 text-sm text-destructive">{reason(error, 'No se pudieron cargar los envíos.')}</p>;
    const { isBase, carriers, cantons } = data.warehouseShipping;
    const refresh = () => client.invalidateQueries({ queryKey: ['warehouse-shipping'] });
    // ECOMM-203: la calculadora del superadministrador no incluye la entrega propia, que define cada almacén.
    const offered = carriers.filter(carrier => isBase ? carrier.active && carrier.kind !== 'OWN_DELIVERY' : carrier.offered);

    // ECOMM-198: contenedor de las consultas @md/@2xl/@3xl de la página (la ruta propia no usa el diseño de página de Vendure).
    return <div className="@container mx-auto max-w-5xl space-y-4 p-4">
        <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
                <h1 className="text-2xl font-semibold">{isBase ? 'Transportistas' : 'Envíos'}</h1>
                <p className="max-w-2xl text-sm text-muted-foreground">{isBase
                    ? 'Operadoras de courier y cooperativas de bus, con su logo y sus tarifas. Solo tú las agregas y editas; cada almacén elige cuáles ofrece y define su entrega propia.'
                    : 'Calcula el costo de un envío, elige las operadoras y cooperativas que ofreces y define tu entrega propia.'}</p>
            </div>
            <CommunityHeader enabled={settings ? settings.communityShipping : null} />
        </header>
        <Tabs value={tab} onValueChange={value => setTab(String(value) as ShippingTab)}>
            {/* ECOMM-198: las cuatro pestañas en una sola fila; en pantallas angostas, con rótulo corto. */}
            <TabsList className="flex h-auto w-full flex-nowrap gap-1 group-data-horizontal/tabs:h-auto" aria-label="Secciones de Envíos" data-shipping-tabs>
                {/* ECOMM-203: la entrega propia la define cada almacén; el superadministrador no la gestiona. */}
                {(Object.keys(TAB_LABELS) as ShippingTab[]).filter(item => !(isBase && item === 'own')).map(item => { const Icon = TAB_ICONS[item]; return <TabsTrigger key={item} value={item} className="h-9 min-w-0 flex-1 gap-1.5 px-2">
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate @2xl:hidden" aria-hidden="true">{TAB_SHORT[item]}</span>
                    <span className="sr-only @2xl:not-sr-only @2xl:truncate">{TAB_LABELS[item]}</span>
                </TabsTrigger>; })}
            </TabsList>
            <TabsContent value="calculator" className="mt-4 space-y-4">
                <CalculatorTab carriers={offered} settings={settings} cantons={cantons} isBase={isBase} />
            </TabsContent>
            <TabsContent value="courier" className="mt-4"><CarrierKindSection kind="COURIER" carriers={carriers} isBase={isBase} onChanged={refresh} /></TabsContent>
            <TabsContent value="bus" className="mt-4"><CarrierKindSection kind="BUS" carriers={carriers} isBase={isBase} onChanged={refresh} /></TabsContent>
            {!isBase && <TabsContent value="own" className="mt-4">
                {!settings
                    ? <CarrierKindSection kind="OWN_DELIVERY" carriers={carriers} isBase={isBase} onChanged={refresh} />
                    : <OwnDeliveryTab carriers={carriers} settings={settings} onChanged={refresh} />}
            </TabsContent>}
        </Tabs>
    </div>;
}

export const shippingRoute: DashboardRouteDefinition = {
    path: '/shipping',
    navMenuItem: { sectionId: 'multivendor', id: 'warehouse-shipping', title: 'Envíos', icon: Truck, requiresPermission: 'ReadSeller' },
    loader: () => ({ breadcrumb: 'Envíos' }),
    component: ShippingPage,
};
