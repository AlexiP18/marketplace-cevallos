import { DIGITAL_WALLETS } from '../digital-wallets';
import { api, Button, Card, CardContent, CardHeader, CardTitle, PermissionGuard, Switch, Tabs, TabsContent, TabsList, TabsTrigger, type DashboardRouteDefinition, useQuery, useQueryClient } from '@vendure/dashboard';
import { activeSalesBlock } from '../active-sales';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import type { ResultOf } from 'gql.tada';
import { type FormEvent, type ReactElement, useEffect, useState } from 'react';
import { Building2, Landmark, Receipt, RefreshCw, UserRound } from 'lucide-react';
import { institutionsQuery, type Institution } from './financial-institutions';
import { formatEcuadorianMobile, InstitutionPicker, isEcuadorianIdentityDocument, isEcuadorianRuc, slugify } from './seller-profile-create';
import { sellerPhotoQuery, sellerProfileDetailDocument } from './seller-profile-detail';
import { SellerLogoPicker, type SellerLogo } from './seller-logo-picker';
import { routeParams } from '../../shared/dashboard/routes';
import { useActionToast } from '../../shared/dashboard/action-toast';

type Profile = NonNullable<ResultOf<typeof sellerProfileDetailDocument>['sellerProfile']>;
const updateProfile = `mutation UpdateSellerProfile($input: UpdateSellerProfileInput!) {
    updateSellerProfile(input: $input) { id }
}`;
const field = 'mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm';

function TextField({ label, name, value, type = 'text', required = false, mobile = false }: { label: string; name: string; value?: string | null; type?: string; required?: boolean; mobile?: boolean }) {
    return <label className="block text-sm">{label}{required && ' *'}<input className={field} name={name} type={type} required={required} defaultValue={value || ''} inputMode={mobile ? 'numeric' : undefined} onInput={mobile ? event => { event.currentTarget.value = formatEcuadorianMobile(event.currentTarget.value); } : undefined} /></label>;
}

export type SellerProfileFormData = Profile;

/** ECOMM-197: pestañas del formulario del vendedor (Mi almacén y la edición del superadministrador). */
type EditTab = 'business' | 'tax' | 'administrator' | 'payments';
const tabTrigger = 'h-8 flex-none gap-1.5';

/**
 * ECOMM-198: interruptor con su texto. Con `name`, Base UI agrega un input oculto y FormData lo lee como una casilla.
 * ECOMM-199: siempre controlado. El `Switch` del dashboard convierte un `checked` ausente en `false`, así que con solo
 * `defaultChecked` quedaba apagado y no respondía al clic; el valor inicial se guarda aquí.
 */
function SwitchRow({ label, hint, name, defaultChecked = false, checked, onCheckedChange }: { label: string; hint?: string; name?: string; defaultChecked?: boolean; checked?: boolean; onCheckedChange?: (checked: boolean) => void }) {
    const [own, setOwn] = useState(defaultChecked);
    return <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm hover:bg-muted/50">
        <Switch name={name} checked={checked ?? own} onCheckedChange={(value: boolean) => { setOwn(value); onCheckedChange?.(value); }} />
        <span className="min-w-0"><span className="block font-medium">{label}</span>{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</span>
    </label>;
}

/**
 * Formulario de datos del vendedor. Lo usan el superadministrador (`/seller-profiles/$id/edit`) y el propio
 * almacén en «Mi almacén»: `afterSave` y `cancel` definen a dónde volver; `editAdministrator` en falso oculta la
 * cuenta de acceso del dueño, que otro administrador del almacén no puede cambiar (el servidor también lo impide).
 */
export function EditForm({ profile, institutions, initialPhoto, afterSave, cancel, editAdministrator = true, formId, onBusyChange }: { profile: Profile; institutions: Institution[]; initialPhoto: SellerLogo | null; afterSave: () => Promise<unknown> | void; cancel?: ReactElement; editAdministrator?: boolean; formId?: string; onBusyChange?: (busy: boolean) => void }) {
    const queryClient = useQueryClient();
    const [logo, setLogo] = useState<SellerLogo | null>(profile.logo ? { id: String(profile.logo.id), preview: profile.logo.preview } : null);
    const [profilePhoto, setProfilePhoto] = useState<SellerLogo | null>(initialPhoto);
    const [hasSecondary, setHasSecondary] = useState(profile.hasSecondaryAccount);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    // ECOMM-184: el slug puede regenerarse desde un nombre nuevo; el enlace anterior redirige al nuevo.
    const [businessName, setBusinessName] = useState(profile.businessName);
    const [slug, setSlug] = useState(profile.slug);
    const suggestedSlug = slugify(businessName);
    // ECOMM-184: con `formId` el botón Guardar va fuera del formulario (en la cabecera de «Mi almacén»).
    useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
    useActionToast(error, setError, 'error');
    const availableInstitutions = institutions.filter(item => item.active || item.name === profile.primaryBankAccount.bankName || item.name === profile.secondaryBankAccount?.bankName);
    const paymentLabels = [['paypal', 'PayPal'], ['transferenciaBancaria', 'Transferencia bancaria'], ['pagoEnLocal', 'Pago en local']] as const;
    const [tab, setTab] = useState<EditTab>('business');
    /** Abre la pestaña con el error y muestra el mensaje del toast. */
    const fail = (message: string, where: EditTab) => { setTab(where); setError(message); };

    /**
     * ECOMM-197: con pestañas, un campo obligatorio vacío puede estar en otra pestaña, donde el navegador no puede
     * señalarlo. El formulario no usa la validación nativa al enviar: abre la pestaña del primer campo inválido y lo marca.
     */
    function showFirstInvalid(form: HTMLFormElement) {
        const invalid = form.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input:invalid, select:invalid, textarea:invalid');
        if (!invalid) return false;
        const panel = invalid.closest<HTMLElement>('[data-edit-tab]')?.dataset.editTab as EditTab | undefined;
        if (panel) setTab(panel);
        requestAnimationFrame(() => { invalid.focus(); invalid.reportValidity(); });
        return true;
    }

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (showFirstInvalid(event.currentTarget)) return;
        const data = new FormData(event.currentTarget);
        const value = (name: string) => String(data.get(name) || '').trim();
        const account = (prefix: string) => ({ bankName: value(`${prefix}BankName`), accountType: value(`${prefix}AccountType`), accountNumber: value(`${prefix}AccountNumber`), accountHolderName: value(`${prefix}AccountHolderName`), accountHolderId: value(`${prefix}AccountHolderId`) });
        const primary = account('primary');
        const secondary = hasSecondary ? account('secondary') : undefined;
        if (!isEcuadorianRuc(value('ruc'))) { fail('Ingresa un RUC ecuatoriano válido.', 'tax'); return; }
        if (!isEcuadorianIdentityDocument(primary.accountHolderId) || (secondary?.accountHolderId && !isEcuadorianIdentityDocument(secondary.accountHolderId))) { fail('La cédula o RUC del titular no es válido.', 'payments'); return; }
        if (![primary, ...(secondary ? [secondary] : [])].every(item => availableInstitutions.some(institution => institution.name === item.bankName))) { fail('Selecciona una institución financiera de la lista.', 'payments'); return; }
        const wallets = DIGITAL_WALLETS.filter(wallet => data.has(`wallet-${wallet.code}`)).map(wallet => wallet.code);
        if (!paymentLabels.some(([name]) => data.has(name)) && !wallets.length) { fail('Selecciona al menos una modalidad de pago.', 'payments'); return; }
        setBusy(true); setError('');
        try {
            await api.mutate(updateProfile, { input: {
                id: profile.id,
                business: { name: value('businessName'), ...(slug !== profile.slug ? { slug } : {}), address: value('address'), contactPhone: value('businessPhone'), logoAssetId: logo?.id ?? null, socialLinks: { whatsapp: value('whatsapp'), instagram: value('instagram'), facebook: value('facebook'), tiktok: value('tiktok'), website: value('website'), googleMaps: value('googleMaps') } },
                tax: { ruc: value('ruc'), contactPhone: value('taxPhone'), regimenSri: value('regimenSri'), obligadoContabilidad: data.has('obligadoContabilidad'), calificacionArtesanalJnda: value('calificacionArtesanalJnda') },
                ...(editAdministrator ? { administrator: { firstName: value('firstName'), lastName: value('lastName'), emailAddress: value('emailAddress'), contactPhone: value('adminPhone'), photoAssetId: profilePhoto?.id ?? null } } : {}),
                paymentModalities: { ...Object.fromEntries(paymentLabels.map(([name]) => [name, data.has(name)])), billeterasDigitales: wallets },
                primaryBankAccount: primary, hasSecondaryAccount: hasSecondary, secondaryBankAccount: secondary,
            } });
            await queryClient.invalidateQueries({ queryKey: ['sellerProfile', String(profile.id)] });
            await queryClient.invalidateQueries({ queryKey: ['seller-administrator-photo', String(profile.id)] });
            await queryClient.invalidateQueries({ queryKey: ['my-administrator-personal-data'] });
            await queryClient.invalidateQueries({ queryKey: ['PaginatedListDataTable'] });
            await afterSave();
        } catch (cause) {
            const message = cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '') : '';
            const emailTaken = /email-address-conflict|email.*(already|exists)|correo.*(registrado|existe)/i.test(message);
            if (emailTaken && editAdministrator) setTab('administrator');
            setError(emailTaken ? 'El correo ya está registrado. Usa otro correo para la cuenta administradora.' : message || 'No se pudieron guardar los cambios.');
        } finally { setBusy(false); }
    }

    const bankFields = (prefix: 'primary' | 'secondary', account: Profile['primaryBankAccount'] | Profile['secondaryBankAccount']) => <div className="grid gap-4 sm:grid-cols-2">
        <InstitutionPicker label="Institución financiera" name={`${prefix}BankName`} institutions={availableInstitutions} initialValue={account?.bankName || ''} />
        <label className="block text-sm">Tipo de cuenta *<select className={field} name={`${prefix}AccountType`} defaultValue={account?.accountType || 'AHORROS'}><option value="AHORROS">Ahorros</option><option value="CORRIENTE">Corriente</option></select></label>
        <TextField label="Número de cuenta" name={`${prefix}AccountNumber`} value={account?.accountNumber} required />
        <TextField label="Nombre del titular" name={`${prefix}AccountHolderName`} value={account?.accountHolderName} required={prefix === 'primary'} />
        <TextField label="Cédula o RUC del titular" name={`${prefix}AccountHolderId`} value={account?.accountHolderId} required={prefix === 'primary'} />
    </div>;

    return <form id={formId} noValidate onSubmit={event => void save(event)} className="space-y-5">
        <Tabs value={tab} onValueChange={next => setTab(String(next) as EditTab)}>
        <TabsList className="h-auto max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto" aria-label="Secciones de los datos del almacén">
            <TabsTrigger value="business" className={tabTrigger}><Building2 className="size-4" aria-hidden="true" />Negocio</TabsTrigger>
            <TabsTrigger value="tax" className={tabTrigger}><Receipt className="size-4" aria-hidden="true" />Tributación</TabsTrigger>
            {editAdministrator && <TabsTrigger value="administrator" className={tabTrigger}><UserRound className="size-4" aria-hidden="true" />Administrador</TabsTrigger>}
            <TabsTrigger value="payments" className={tabTrigger} data-tour="payment-data"><Landmark className="size-4" aria-hidden="true" />Cobros</TabsTrigger>
        </TabsList>
        {/* keepMounted: los campos de las pestañas ocultas también se envían al guardar. */}
        <TabsContent value="business" keepMounted data-edit-tab="business" className="mt-4">
        <Card data-tour="business-data"><CardHeader><CardTitle>Datos del negocio</CardTitle></CardHeader><CardContent className="space-y-4">
            <SellerLogoPicker value={logo} onChange={setLogo} />
            <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">Nombre del negocio *<input className={field} name="businessName" required value={businessName} onChange={event => setBusinessName(event.currentTarget.value)} /></label>
                <div className="text-sm">
                    <label htmlFor="seller-slug" className="block">Slug de la tienda</label>
                    <div className="flex items-end gap-2">
                        <input id="seller-slug" className={`${field} min-w-0 flex-1`} value={slug} readOnly aria-describedby="seller-slug-help" />
                        <Button type="button" variant="outline" className="h-9 shrink-0" disabled={busy || !suggestedSlug || suggestedSlug === slug} onClick={() => setSlug(suggestedSlug)}>
                            <RefreshCw className="size-4" aria-hidden="true" />Regenerar
                        </Button>
                    </div>
                    <p id="seller-slug-help" className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        {slug !== profile.slug ? `Al guardar, el enlace pasa a /workshops/${slug}. El anterior (/workshops/${profile.slug}) y los QR ya impresos llevarán al nuevo.`
                            : suggestedSlug && suggestedSlug !== slug ? `Si cambiaste el nombre, «Regenerar» crea el slug ${suggestedSlug}.` : 'Es parte del enlace de tu página en la tienda.'}
                    </p>
                </div>
                <TextField label="Dirección" name="address" value={profile.address} required />
                <TextField label="Celular del negocio" name="businessPhone" value={profile.contactPhone} required mobile />
                <TextField label="WhatsApp" name="whatsapp" value={profile.socialLinks?.whatsapp} mobile />
                <TextField label="Instagram" name="instagram" value={profile.socialLinks?.instagram} />
                <TextField label="Facebook" name="facebook" value={profile.socialLinks?.facebook} />
                <TextField label="TikTok" name="tiktok" value={profile.socialLinks?.tiktok} />
                <TextField label="Sitio web" name="website" value={profile.socialLinks?.website} />
                <div className="sm:col-span-2">
                    <TextField label="Ubicación en Google Maps (enlace)" name="googleMaps" value={profile.socialLinks?.googleMaps} type="url" />
                    <p className="mt-1 text-xs text-muted-foreground">En Google Maps, busca tu local, pulsa «Compartir» y copia el enlace (por ejemplo, https://maps.app.goo.gl/…). Los compradores lo verán junto a tu dirección.</p>
                </div>
            </div>
        </CardContent></Card>
        </TabsContent>
        <TabsContent value="tax" keepMounted data-edit-tab="tax" className="mt-4">
        <Card><CardHeader><CardTitle>Tributación SRI</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
            <TextField label="RUC" name="ruc" value={profile.ruc} required />
            <TextField label="Celular tributario" name="taxPhone" value={profile.taxContactPhone} required mobile />
            <label className="block text-sm">Régimen SRI<select name="regimenSri" className={field} defaultValue={profile.regimenSri}><option value="GENERAL">General</option><option value="RIMPE_EMPRENDEDOR">RIMPE Emprendedor</option><option value="RIMPE_NEGOCIO_POPULAR">RIMPE Negocio Popular</option><option value="OTRO">Otro</option></select></label>
            <TextField label="Calificación artesanal JNDA" name="calificacionArtesanalJnda" value={profile.calificacionArtesanalJnda} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="obligadoContabilidad" defaultChecked={profile.obligadoContabilidad} />Obligado a llevar contabilidad</label>
        </CardContent></Card>
        </TabsContent>
        {editAdministrator && <TabsContent value="administrator" keepMounted data-edit-tab="administrator" className="mt-4"><Card><CardHeader><CardTitle>Administrador</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><SellerLogoPicker label="Foto de perfil" value={profilePhoto} onChange={setProfilePhoto} /></div>
            <TextField label="Nombres" name="firstName" value={profile.adminFirstName} required />
            <TextField label="Apellidos" name="lastName" value={profile.adminLastName} required />
            <TextField label="Correo de acceso" name="emailAddress" value={profile.adminEmail} type="email" required />
            <TextField label="Celular" name="adminPhone" value={profile.adminPhone} required mobile />
        </CardContent></Card></TabsContent>}
        <TabsContent value="payments" keepMounted data-edit-tab="payments" className="mt-4">
        <Card><CardHeader><CardTitle>Modalidades de pago y cuentas</CardTitle></CardHeader><CardContent className="space-y-4">
            <fieldset className="space-y-2" data-payment-modalities>
                <legend className="text-sm font-medium">Modalidades de cobro</legend>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {paymentLabels.map(([name, label]) => <SwitchRow key={name} name={name} label={label} defaultChecked={profile.paymentModalities[name]} />)}
                    {DIGITAL_WALLETS.map(wallet => <SwitchRow key={wallet.code} name={`wallet-${wallet.code}`} label={wallet.name} hint="Billetera digital" defaultChecked={profile.paymentModalities.billeterasDigitales.includes(wallet.code)} />)}
                </div>
            </fieldset>
            <h3 className="font-medium">Cuenta principal</h3>{bankFields('primary', profile.primaryBankAccount)}
            <div className="max-w-sm"><SwitchRow label="Cuenta secundaria" hint={hasSecondary ? 'Completa sus datos abajo.' : 'Opcional.'} checked={hasSecondary} onCheckedChange={setHasSecondary} /></div>
            {hasSecondary && <><h3 className="font-medium">Cuenta secundaria</h3>{bankFields('secondary', profile.secondaryBankAccount)}</>}
        </CardContent></Card>
        </TabsContent>
        </Tabs>
        {!formId && <div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</Button>{cancel}</div>}
    </form>;
}

function SellerProfileEditPage() {
    const { id } = useParams({ strict: false }) as { id: string };
    const navigate = useNavigate();
    const profile = useQuery({ queryKey: ['sellerProfile', id], queryFn: () => api.query(sellerProfileDetailDocument, { id }) });
    const photo = useQuery({ queryKey: ['seller-administrator-photo', id], queryFn: () => api.query<{ sellerProfile: { administratorPhoto: SellerLogo | null } | null }>(sellerPhotoQuery, { id }) });
    const institutions = useQuery({ queryKey: ['financial-institutions'], queryFn: () => api.query<{ financialInstitutions: Institution[] }>(institutionsQuery) });
    return <PermissionGuard requires="SuperAdmin"><div className="mx-auto max-w-4xl space-y-5 p-6">
        <h1 className="text-2xl font-semibold">Editar vendedor / almacenista</h1>
        {(profile.isLoading || institutions.isLoading || photo.isLoading) ? <p>Cargando datos…</p> : profile.error || institutions.error || photo.error ? <p role="alert">No se pudieron cargar los datos del vendedor o las instituciones.</p> : profile.data?.sellerProfile && profile.data.sellerProfile.activeSales > 0 ? <div role="note" className="space-y-3 rounded-md border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100" data-active-sales-notice>
            {/* ECOMM-162: con ventas en curso no se editan los datos del taller (el servidor también lo rechaza). */}
            <p>{activeSalesBlock(profile.data.sellerProfile.activeSales, 'edit', profile.data.sellerProfile.businessName)}</p>
            <Button variant="outline" render={<Link to="/seller-profiles/$id" params={routeParams({ id })} />}>Volver al vendedor</Button>
        </div> : profile.data?.sellerProfile ? <EditForm profile={profile.data.sellerProfile} institutions={institutions.data?.financialInstitutions || []} initialPhoto={photo.data?.sellerProfile?.administratorPhoto ?? null}
            afterSave={() => navigate({ to: '/seller-profiles/$id', params: routeParams({ id }) })}
            cancel={<Button variant="outline" render={<Link to="/seller-profiles/$id" params={routeParams({ id })} />}>Cancelar</Button>} /> : <p>Perfil de vendedor no encontrado.</p>}
    </div></PermissionGuard>;
}

export const sellerProfileEdit: DashboardRouteDefinition = {
    path: '/seller-profiles/$id/edit',
    loader: () => ({ breadcrumb: [{ label: 'Vendedores', path: '/seller-profiles' }, { label: 'Editar' }] }),
    component: () => <SellerProfileEditPage />,
};
