import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, Switch, useAuth, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Building2, ExternalLink, Globe, Mail, MapPin, MessageCircle, Palette, Phone, RotateCcw, Store, type LucideIcon } from 'lucide-react';
import { type CSSProperties, type FormEvent, type ReactNode, useEffect, useState } from 'react';
import './my-warehouse.css';
import { institutionsQuery, type Institution } from './financial-institutions';
import { EditForm } from './seller-profile-edit';
import { sellerPhotoQuery, sellerProfileDetailDocument } from './seller-profile-detail';
import { SellerLogoPicker, type SellerLogo } from './seller-logo-picker';
import { ScheduleEditor } from './schedule-editor';
import { formatWorkshopSchedule } from '../workshop-schedule';
import {
    DEFAULT_WORKSHOP_STOREFRONT,
    mergeWorkshopStorefront,
    resolveWorkshopTheme,
    WORKSHOP_TEXT_LIMITS,
    type WorkshopBackgroundPreset,
    type WorkshopBackgroundType,
    type WorkshopStorefrontSettings,
} from '../workshop-theme';
import { showActionToast, useActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';

type Storefront = Omit<WorkshopStorefrontSettings, 'backgroundImageId'> & { backgroundImage: SellerLogo | null; configured: boolean };
type Current = { sellerProfileId: string; slug: string; businessName: string; storefront: Storefront };

const STOREFRONT_FIELDS = `backgroundType backgroundPreset gradientFrom gradientTo gradientAngle solidColor backgroundImage { id preview } overlayOpacity
    primaryColor accentColor tagline about schedule scheduleRules showAddress showPhone showEmail showWhatsapp showSocial configured`;
const currentQuery = `query CurrentWorkshopStorefront { currentWorkshopStorefront { sellerProfileId slug businessName storefront { ${STOREFRONT_FIELDS} } } }`;
const presetsQuery = `query WorkshopBackgroundPresets { workshopBackgroundPresets { code name css tone } }`;
const saveMutation = `mutation UpdateWorkshopStorefront($input: UpdateWorkshopStorefrontInput!) { updateCurrentWorkshopStorefront(input: $input) { sellerProfileId } }`;
/** ECOMM-198: el logo es del perfil del almacén; se cambia con la misma mutación de «Mi almacén», solo con el logo. */
const saveLogoMutation = `mutation UpdateSellerLogo($input: UpdateSellerProfileInput!) { updateSellerProfile(input: $input) { id } }`;
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const field = 'mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm';

/** En desarrollo la tienda corre en el puerto 3001; en producción comparte dominio con el dashboard (Nginx). */
function storefrontUrl(slug: string) {
    const origin = window.location.port === '3000' ? window.location.origin.replace(/:3000$/, ':3001') : window.location.origin;
    return `${origin}/es/workshops/${encodeURIComponent(slug)}`;
}

function useCurrentWarehouse() {
    const { activeChannel } = useChannel();
    return useQuery({ queryKey: ['current-workshop-storefront', activeChannel?.id], queryFn: () => api.query(currentQuery) as Promise<{ currentWorkshopStorefront: Current }> });
}

function PageShell({ title, description, icon, actions, children }: { title: string; description: string; icon: ReactNode; actions?: ReactNode; children: ReactNode }) {
    return <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        <header className="flex flex-wrap items-start gap-x-3 gap-y-2">
            <span className="mt-1 text-muted-foreground">{icon}</span>
            <div className="min-w-0 flex-1"><h1 className="text-2xl font-semibold">{title}</h1><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>
            {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
        </header>
        {children}
    </div>;
}

// ---------- Datos del almacén ----------

const MY_WAREHOUSE_FORM = 'my-warehouse-form';

function MyWarehousePage() {
    const { user } = useAuth();
    const client = useQueryClient();
    const current = useCurrentWarehouse();
    const id = current.data?.currentWorkshopStorefront.sellerProfileId;
    const profile = useQuery({ queryKey: ['sellerProfile', id], enabled: !!id, queryFn: () => api.query(sellerProfileDetailDocument, { id: id! }) });
    const photo = useQuery({ queryKey: ['seller-administrator-photo', id], enabled: !!id, queryFn: () => api.query<{ sellerProfile: { administratorPhoto: SellerLogo | null } | null }>(sellerPhotoQuery, { id: id! }) });
    const institutions = useQuery({ queryKey: ['financial-institutions', 'active'], queryFn: () => api.query<{ financialInstitutions: Institution[] }>(institutionsQuery) });
    const [saved, setSaved] = useState(0);
    const [saving, setSaving] = useState(false);
    const data = profile.data?.sellerProfile;
    // El almacén recibe solo las instituciones activas; se agregan las de sus cuentas actuales para poder conservarlas.
    const options = [...(institutions.data?.financialInstitutions ?? [])];
    for (const name of [data?.primaryBankAccount.bankName, data?.secondaryBankAccount?.bankName]) {
        if (name && !options.some(item => item.name === name)) options.push({ id: `current-${name}`, name, kind: 'OTRO', ruc: null, active: false });
    }
    const loading = current.isLoading || profile.isLoading || photo.isLoading || institutions.isLoading;
    const failed = current.error || profile.error || photo.error || institutions.error;
    const isOwner = !!data?.administrator && String(data.administrator.id) === String(user?.id);

    // ECOMM-184: «Guardar cambios» va en la cabecera y envía el formulario de abajo (atributo `form`).
    const saveButton = data ? <div className="flex flex-wrap gap-2">
        {/* ECOMM-198: la guía de inicio se abre desde la barra superior, con su progreso. */}
        <Button type="submit" form={MY_WAREHOUSE_FORM} disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</Button>
    </div> : null;
    return <PageShell title="Mi almacén" description="Datos de tu negocio, contacto, tributación y cuentas para cobrar." icon={<Building2 className="size-6" aria-hidden="true" />} actions={saveButton}>
        {loading ? <p>Cargando datos…</p> : failed ? <p role="alert">{reason(failed, 'No se pudieron cargar los datos del almacén.')}</p> : data ? <>
            {!isOwner && <p className="text-sm text-muted-foreground">La cuenta de acceso del dueño ({data.adminEmail}) solo la cambia el propio dueño.</p>}
            <EditForm key={saved} formId={MY_WAREHOUSE_FORM} onBusyChange={setSaving} profile={data} institutions={options} initialPhoto={photo.data?.sellerProfile?.administratorPhoto ?? null} editAdministrator={isOwner}
                afterSave={async () => {
                    await client.invalidateQueries({ queryKey: ['current-workshop-storefront'] });
                    await profile.refetch();
                    setSaved(value => value + 1);
                    showActionToast('Datos guardados.', 'success');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }} />
        </> : <p>No se encontró el perfil de tu almacén.</p>}
    </PageShell>;
}

// ---------- Página en la tienda ----------

function toSettings(storefront: Storefront): WorkshopStorefrontSettings {
    const { backgroundImage, configured: _configured, ...rest } = storefront;
    return { ...rest, backgroundImageId: backgroundImage?.id ?? null };
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
    const [text, setText] = useState(value);
    useEffect(() => setText(value), [value]);
    return <label className="block text-sm">{label}
        <span className="mt-1 flex items-center gap-2">
            <input type="color" value={value} onChange={event => onChange(event.target.value)} className="h-9 w-12 cursor-pointer rounded border bg-background p-1" aria-label={`${label}: selector`} />
            <input className="h-9 w-28 rounded-md border bg-background px-2 font-mono text-sm uppercase" value={text} maxLength={7} aria-label={`${label}: código hexadecimal`}
                onChange={event => { setText(event.target.value); if (/^#[0-9a-f]{6}$/i.test(event.target.value)) onChange(event.target.value.toLowerCase()); }} />
        </span>
    </label>;
}

const BACKGROUND_TYPES: Array<[WorkshopBackgroundType, string]> = [['PRESET', 'Galería'], ['GRADIENT', 'Degradado'], ['SOLID', 'Color sólido'], ['IMAGE', 'Imagen propia']];
// ECOMM-198: sin «Enlace al catálogo mayorista»: la página del taller ya muestra su catálogo.
const VISIBILITY: Array<[keyof Pick<WorkshopStorefrontSettings, 'showAddress' | 'showPhone' | 'showEmail' | 'showWhatsapp' | 'showSocial'>, string, LucideIcon]> = [
    ['showAddress', 'Dirección', MapPin], ['showPhone', 'Teléfono', Phone], ['showEmail', 'Correo', Mail], ['showWhatsapp', 'WhatsApp', MessageCircle],
    ['showSocial', 'Redes sociales y sitio web', Globe],
];

/** Réplica simplificada de la cabecera de `/workshops/[slug]` para ver el resultado antes de guardar. */
function StorefrontPreview({ settings, image, name, logo, address, phone }: { settings: WorkshopStorefrontSettings; image: SellerLogo | null; name: string; logo: string | null; address: string; phone: string }) {
    const theme = resolveWorkshopTheme(settings);
    const style: CSSProperties = { color: theme.textColor, ...(theme.backgroundCss ? { background: theme.backgroundCss } : {}) };
    const pill: CSSProperties = { backgroundColor: settings.primaryColor, color: theme.primaryForeground };
    return <div className="overflow-hidden rounded-xl border bg-background shadow-sm">
        <div className="relative isolate p-5 sm:p-6" style={style}>
            {settings.backgroundType === 'IMAGE' && image && <>
                <img src={image.preview} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
                <div className="absolute inset-0 -z-10 bg-black" style={{ opacity: settings.overlayOpacity / 100 }} />
            </>}
            <div className="flex items-center gap-4">
                <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white">{logo ? <img src={logo} alt="" className="h-full w-full object-contain p-1" /> : <Store className="size-7 text-slate-600" aria-hidden="true" />}</div>
                <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] opacity-80">Taller</p>
                    <p className="truncate text-xl font-bold">{name}</p>
                    {settings.tagline && <p className="mt-0.5 text-sm opacity-90">{settings.tagline}</p>}
                </div>
            </div>
            {settings.showAddress && address && <p className="mt-4 flex items-start gap-2 text-xs opacity-90"><MapPin className="size-3.5 shrink-0" aria-hidden="true" />{address}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
                {settings.showPhone && phone && <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1" style={pill}><Phone className="size-3" aria-hidden="true" />Llamar</span>}
                {settings.showEmail && <span className="rounded-full px-2.5 py-1" style={pill}>Correo</span>}
                {settings.showWhatsapp && <span className="rounded-full px-2.5 py-1" style={pill}>WhatsApp</span>}
                {settings.showSocial && <span className="rounded-full px-2.5 py-1" style={pill}>Redes</span>}
            </div>
            {/* ECOMM-198: el color de acento es la franja al pie de la cabecera, como en la tienda. */}
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5" style={{ backgroundColor: settings.accentColor }} />
        </div>
        {(settings.about || settings.schedule) && <div className="space-y-2 border-t p-4 text-xs">
            {settings.about && <p className="line-clamp-4 whitespace-pre-line"><span className="font-semibold" style={{ color: settings.primaryColor === '#ffffff' ? undefined : settings.primaryColor }}>Sobre nosotros. </span>{settings.about}</p>}
            {settings.schedule && <p className="whitespace-pre-line"><span className="font-semibold">Horario: </span>{settings.schedule}</p>}
        </div>}
        <div className="border-t p-3 text-[11px] text-muted-foreground">Vista previa aproximada. Los productos aparecen debajo de la cabecera.</div>
    </div>;
}

function StorefrontForm({ current, presets, profile }: { current: Current; presets: WorkshopBackgroundPreset[]; profile: { logo: SellerLogo | null; address: string; phone: string } }) {
    const client = useQueryClient();
    const [settings, setSettings] = useState<WorkshopStorefrontSettings>(() => toSettings(current.storefront));
    const [image, setImage] = useState<SellerLogo | null>(current.storefront.backgroundImage);
    const [logo, setLogo] = useState<SellerLogo | null>(profile.logo);
    const logoChanged = (logo?.id ?? null) !== (profile.logo?.id ?? null);
    const [busy, setBusy] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(error, setError, 'error');
    const set = <K extends keyof WorkshopStorefrontSettings>(key: K, value: WorkshopStorefrontSettings[K]) => { setSettings(previous => ({ ...previous, [key]: value })); setMessage(''); };
    // ECOMM-139: con horario por días se envían las reglas; si no, el texto anterior (vacío si se quitó).
    const { scheduleRules, schedule, ...rest } = settings;
    const draft = { ...rest, backgroundImageId: image?.id ?? null, ...(scheduleRules ? { scheduleRules } : { schedule }) };

    async function save(event: FormEvent) {
        event.preventDefault();
        const checked = mergeWorkshopStorefront(DEFAULT_WORKSHOP_STOREFRONT, draft);
        if ('error' in checked) { setError(checked.error); return; }
        setBusy(true); setError(''); setMessage('');
        try {
            await api.mutate(saveMutation, { input: draft });
            if (logoChanged) {
                await api.mutate(saveLogoMutation, { input: { id: current.sellerProfileId, business: { logoAssetId: logo?.id ?? null } } });
                await client.invalidateQueries({ queryKey: ['sellerProfile', String(current.sellerProfileId)] });
            }
            await client.invalidateQueries({ queryKey: ['current-workshop-storefront'] });
            setMessage('Página guardada. La tienda la muestra en unos minutos.');
        } catch (cause) { setError(reason(cause, 'No se pudo guardar la página.')); }
        finally { setBusy(false); }
    }

    return <form onSubmit={event => void save(event)} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
        <div className="space-y-5">
            <Card data-storefront-logo>
                <CardHeader><CardTitle>Logo del negocio</CardTitle><CardDescription>Aparece en la cabecera de tu página, en el carrusel del inicio y en tus etiquetas. Es el mismo logo de Mi almacén.</CardDescription></CardHeader>
                <CardContent><SellerLogoPicker label="Logo del negocio" value={logo} onChange={value => { setLogo(value); setMessage(''); }} /></CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle>Fondo</CardTitle><CardDescription>El fondo de la cabecera de tu página en la tienda.</CardDescription></CardHeader>
                <CardContent className="space-y-4">
                    <div role="radiogroup" aria-label="Tipo de fondo" className="flex flex-wrap gap-2">
                        {BACKGROUND_TYPES.map(([type, label]) => <button key={type} type="button" role="radio" aria-checked={settings.backgroundType === type}
                            onClick={() => set('backgroundType', type)}
                            className={`rounded-full border px-3 py-1.5 text-sm ${settings.backgroundType === type ? 'border-primary bg-primary text-primary-foreground' : 'hover:border-primary'}`}>{label}</button>)}
                    </div>
                    {settings.backgroundType === 'PRESET' && <div role="radiogroup" aria-label="Fondos de la galería" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {presets.map(preset => <button key={preset.code} type="button" role="radio" aria-checked={settings.backgroundPreset === preset.code} onClick={() => set('backgroundPreset', preset.code)}
                            className={`overflow-hidden rounded-lg border-2 text-left text-sm ${settings.backgroundPreset === preset.code ? 'border-primary ring-2 ring-primary/30' : 'border-transparent hover:border-muted-foreground/40'}`}>
                            <span className="block h-16" style={{ background: preset.css }} aria-hidden="true" />
                            <span className="block bg-background px-2 py-1">{preset.name}</span>
                        </button>)}
                    </div>}
                    {settings.backgroundType === 'GRADIENT' && <div className="grid gap-4 sm:grid-cols-3">
                        <ColorField label="Color inicial" value={settings.gradientFrom} onChange={value => set('gradientFrom', value)} />
                        <ColorField label="Color final" value={settings.gradientTo} onChange={value => set('gradientTo', value)} />
                        <label className="block text-sm">Dirección ({settings.gradientAngle}°)
                            <input type="range" min={0} max={360} step={15} value={settings.gradientAngle} onChange={event => set('gradientAngle', Number(event.target.value))} className="mt-3 w-full" />
                        </label>
                    </div>}
                    {settings.backgroundType === 'SOLID' && <ColorField label="Color de fondo" value={settings.solidColor} onChange={value => set('solidColor', value)} />}
                    {settings.backgroundType === 'IMAGE' && <div className="space-y-4">
                        <SellerLogoPicker label="Imagen de fondo" value={image} onChange={value => { setImage(value); setMessage(''); }} />
                        <p className="text-xs text-muted-foreground">Usa una foto horizontal de al menos 1600 px de ancho: tu taller, tus productos o tus materiales.</p>
                        <label className="block text-sm">Oscurecimiento para que el texto se lea ({settings.overlayOpacity} %)
                            <input type="range" min={20} max={80} step={5} value={settings.overlayOpacity} onChange={event => set('overlayOpacity', Number(event.target.value))} className="mt-3 w-full" />
                        </label>
                    </div>}
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle>Colores institucionales</CardTitle><CardDescription>Se usan en los botones y enlaces de tu página. El color del texto se ajusta solo para que se lea.</CardDescription></CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                    <ColorField label="Color principal" value={settings.primaryColor} onChange={value => set('primaryColor', value)} />
                    <ColorField label="Color de acento" value={settings.accentColor} onChange={value => set('accentColor', value)} />
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle>Información</CardTitle><CardDescription>Lo que quieres contar a tus compradores y qué datos de contacto mostrar.</CardDescription></CardHeader>
                <CardContent className="space-y-4">
                    <label className="block text-sm">Lema <span className="text-muted-foreground">({settings.tagline.length}/{WORKSHOP_TEXT_LIMITS.tagline})</span>
                        <input className={field} value={settings.tagline} maxLength={WORKSHOP_TEXT_LIMITS.tagline} placeholder="Ej.: Calzado de cuero hecho a mano en Cevallos" onChange={event => set('tagline', event.target.value)} />
                    </label>
                    <label className="block text-sm">Sobre nosotros <span className="text-muted-foreground">({settings.about.length}/{WORKSHOP_TEXT_LIMITS.about})</span>
                        <textarea className="mt-1 min-h-32 w-full rounded-md border bg-background px-3 py-2 text-sm" value={settings.about} maxLength={WORKSHOP_TEXT_LIMITS.about} placeholder="Historia del taller, materiales, especialidades…" onChange={event => set('about', event.target.value)} />
                    </label>
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">Horario de atención</legend>
                        <ScheduleEditor value={settings.scheduleRules} legacyText={settings.schedule}
                            onChange={rules => { setSettings(previous => ({ ...previous, scheduleRules: rules, schedule: rules ? formatWorkshopSchedule(rules) : '' })); setMessage(''); }} />
                    </fieldset>
                    <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">Mostrar en la página</legend>
                        {/* ECOMM-197: interruptores con su icono; el estado también se lee en el texto «Visible» u «Oculto». */}
                        <div className="grid gap-2 sm:grid-cols-2">
                            {VISIBILITY.map(([key, label, Icon]) => <label key={key} data-visibility={key}
                                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-muted/50 has-[[data-checked]]:border-primary/50">
                                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                <span className="min-w-0 flex-1">
                                    <span className="block font-medium">{label}</span>
                                    <span className="block text-xs text-muted-foreground">{settings[key] ? 'Visible' : 'Oculto'}</span>
                                </span>
                                <Switch checked={settings[key]} onCheckedChange={checked => set(key, checked)} />
                            </label>)}
                        </div>
                    </fieldset>
                </CardContent>
            </Card>
        </div>
        <aside className="my-warehouse-preview space-y-2" aria-label="Vista previa">
            <h2 className="text-sm font-medium">Vista previa</h2>
            <StorefrontPreview settings={settings} image={image} name={current.businessName} logo={logo?.preview ?? null} address={profile.address} phone={profile.phone} />
            {/* ECOMM-198: las acciones van bajo la vista previa, que sigue el desplazamiento. */}
            <div className="grid gap-2 pt-1 sm:grid-cols-2" data-storefront-actions>
                <Button type="submit" disabled={busy} className="sm:col-span-2">{busy ? 'Guardando…' : 'Guardar página'}</Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmReset(true)}><RotateCcw className="size-4" aria-hidden="true" />Restablecer valores</Button>
                <Button variant="outline" render={<a href={storefrontUrl(current.slug)} target="_blank" rel="noopener noreferrer" />}><ExternalLink className="size-4" aria-hidden="true" />Ver mi página</Button>
            </div>
        </aside>
        <ConfirmDialog
            open={confirmReset}
            onOpenChange={setConfirmReset}
            title="Restablecer valores de la tienda"
            description="Se restaurarán los colores, textos y opciones de visibilidad predeterminados en este borrador. El logo no cambia."
            confirmLabel="Restablecer"
            variant="destructive"
            onConfirm={() => { setSettings({ ...DEFAULT_WORKSHOP_STOREFRONT }); setImage(null); setMessage(''); setError(''); setConfirmReset(false); }}
        />
    </form>;
}

function StorefrontPage() {
    const current = useCurrentWarehouse();
    const presets = useQuery({ queryKey: ['workshop-background-presets'], queryFn: () => api.query(presetsQuery) as Promise<{ workshopBackgroundPresets: WorkshopBackgroundPreset[] }> });
    const id = current.data?.currentWorkshopStorefront.sellerProfileId;
    const profile = useQuery({ queryKey: ['sellerProfile', id], enabled: !!id, queryFn: () => api.query(sellerProfileDetailDocument, { id: id! }) });
    const loading = current.isLoading || presets.isLoading || profile.isLoading;
    const failed = current.error || presets.error || profile.error;
    const data = current.data?.currentWorkshopStorefront;
    const seller = profile.data?.sellerProfile;
    return <PageShell title="Página en la tienda" description="Personaliza cómo ven los compradores la página de tu taller: fondo, colores e información." icon={<Palette className="size-6" aria-hidden="true" />}>
        {loading ? <p>Cargando…</p> : failed ? <p role="alert">{reason(failed, 'No se pudo cargar la página del taller.')}</p> : data && <StorefrontForm key={data.sellerProfileId} current={data} presets={presets.data?.workshopBackgroundPresets ?? []}
            profile={{ logo: seller?.logo ? { id: String(seller.logo.id), preview: seller.logo.preview } : null, address: seller?.address ?? '', phone: seller?.contactPhone ?? '' }} />}
    </PageShell>;
}

export const myWarehouseRoute: DashboardRouteDefinition = {
    path: '/my-warehouse',
    navMenuItem: { sectionId: 'multivendor', id: 'my-warehouse', title: 'Mi almacén', icon: Building2, requiresPermission: 'UpdateSeller' },
    loader: () => ({ breadcrumb: 'Mi almacén' }),
    component: MyWarehousePage,
};

export const myWarehouseStorefrontRoute: DashboardRouteDefinition = {
    path: '/my-storefront',
    navMenuItem: { sectionId: 'multivendor', id: 'my-warehouse-storefront', title: 'Página en la tienda', icon: Palette, requiresPermission: 'UpdateSeller' },
    loader: () => ({ breadcrumb: [{ label: 'Mi almacén', path: '/my-warehouse' }, { label: 'Página en la tienda' }] }),
    component: StorefrontPage,
};
