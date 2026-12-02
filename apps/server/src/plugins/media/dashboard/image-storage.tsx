import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardAlertDefinition, type DashboardRouteDefinition, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, useState } from 'react';
import { Images } from 'lucide-react';
import { useActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';

export type CloudinaryStatus = {
    available: boolean; workshop: boolean; connected: boolean;
    cloudName: string | null; apiKey: string | null; verifiedAt: string | null;
    lastError: string | null; lastErrorAt: string | null;
    storageUsedBytes: number; storageQuotaBytes: number;
};
const statusQuery = `query SellerCloudinary { currentSellerCloudinary { available workshop connected cloudName apiKey verifiedAt lastError lastErrorAt storageUsedBytes storageQuotaBytes } }`;
const saveMutation = `mutation SetSellerCloudinary($input: SellerCloudinaryInput!) { setCurrentSellerCloudinary(input: $input) { connected } }`;
const removeMutation = `mutation RemoveSellerCloudinary { removeCurrentSellerCloudinary { connected } }`;

const inputClass = 'mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm';
/** El cliente GraphQL del dashboard antepone un prefijo técnico; al taller solo le sirve el motivo. */
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const dateTime = (value: string) => new Date(value).toLocaleString('es-EC');
/** Igual que `formatGigabytes` del servidor: GB, o MB por debajo de 1 GB. */
const gigabytes = (bytes: number) => bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toLocaleString('es-EC', { maximumFractionDigits: 2 })} GB`
    : `${(bytes / 1024 ** 2).toLocaleString('es-EC', { maximumFractionDigits: 1 })} MB`;
/** Desde el 80 % del cupo se sugiere Cloudinary (ECOMM-105). */
const usage = (status: CloudinaryStatus) => status.storageQuotaBytes > 0 ? status.storageUsedBytes / status.storageQuotaBytes : 0;

/** Espacio usado en el sistema y, cerca del límite, la sugerencia de conectar Cloudinary (ECOMM-105). */
function StorageUsage({ status }: { status: CloudinaryStatus }) {
    const ratio = usage(status);
    const percent = Math.min(100, Math.round(ratio * 100));
    const full = ratio >= 1;
    return <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2"><span>Espacio usado</span><strong>{gigabytes(status.storageUsedBytes)} de {gigabytes(status.storageQuotaBytes)}</strong></div>
        <div className="h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Espacio de imágenes usado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <div className={`h-full ${full ? 'bg-destructive' : ratio >= 0.8 ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${percent}%` }} />
        </div>
        <p className="text-xs text-muted-foreground">{percent} % · Cuenta el tamaño de los originales; las fotos que pasan a tu Cloudinary dejan de ocupar este espacio.</p>
        {!status.connected && ratio >= 0.8 && <p role="alert" className={`rounded-md border p-2 text-xs ${full ? 'border-destructive/50 bg-destructive/10' : 'border-amber-500/50 bg-amber-500/10'}`}>
            {full
                ? <><strong>Alcanzaste tu límite: ya no puedes subir imágenes al sistema.</strong> Borra imágenes que no uses o conecta tu cuenta de Cloudinary: tus fotos de productos se guardarán ahí y liberarán este espacio.</>
                : <><strong>Te queda poco espacio.</strong> Te recomendamos conectar tu cuenta de Cloudinary: tus fotos de productos se guardarán ahí y liberarán este espacio.</>}
        </p>}
    </div>;
}

/** Aviso del último traslado fallido: las fotos se están guardando en el sistema. */
function FailureNotice({ status }: { status: CloudinaryStatus }) {
    if (!status.lastError) return null;
    return <div role="alert" className="space-y-1 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
        <p><strong>Tu cuenta de Cloudinary tiene un problema; las fotos se están guardando en el sistema.</strong></p>
        <p className="text-xs">Cloudinary respondió: «{status.lastError}»{status.lastErrorAt ? ` (${dateTime(status.lastErrorAt)})` : ''}.</p>
        <p className="text-xs">Revisa tu cuota y tus credenciales en Cloudinary y vuelve a guardarlas aquí. Las fotos que queden en el sistema se trasladan la próxima vez que edites el producto.</p>
    </div>;
}

/** Almacenamiento de las fotos de productos del taller: el del sistema (predeterminado) o su propia cuenta de Cloudinary (ECOMM-103). */
function ImageStoragePage() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const key = ['seller-cloudinary', activeChannel?.id];
    const { data, error, isLoading } = useQuery({ queryKey: key, queryFn: () => api.query(statusQuery) as Promise<{ currentSellerCloudinary: CloudinaryStatus }> });
    const [editing, setEditing] = useState(false);
    const [accepted, setAccepted] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    // ECOMM-178: modales en lugar de la alerta del navegador. «Volver al sistema» explica que primero hay que desconectar.
    const [backToSystem, setBackToSystem] = useState(false);
    const [confirmDisconnect, setConfirmDisconnect] = useState(false);
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    const status = data?.currentSellerCloudinary;

    async function refresh() {
        await client.invalidateQueries({ queryKey: key });
        await client.invalidateQueries({ queryKey: ['seller-cloudinary-alert'] });
    }

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(saveMutation, { input: { cloudName: String(form.get('cloudName') || ''), apiKey: String(form.get('apiKey') || ''), apiSecret: String(form.get('apiSecret') || '') } });
            await refresh();
            setEditing(false); setAccepted(false);
            setMessage('Cuenta verificada y conectada. Tus fotos de productos se están trasladando a tu Cloudinary en segundo plano; las nuevas irán ahí al asignarlas a un producto.');
        } catch (cause) {
            setFailure(reason(cause, 'No se pudo conectar la cuenta de Cloudinary.'));
        } finally { setBusy(false); }
    }

    async function disconnect() {
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(removeMutation, {}); await refresh();
            setConfirmDisconnect(false); setEditing(false);
            setMessage('Cloudinary desconectado. Ahora las fotos se guardan en el sistema.');
        }
        catch (cause) { setFailure(reason(cause, 'No se pudo desconectar la cuenta.')); }
        finally { setBusy(false); }
    }

    return <div className="space-y-4 p-4 sm:p-6">
        <div>
            <h1 className="text-2xl font-semibold">Imágenes</h1>
            <p className="text-sm text-muted-foreground">Elige dónde se guardan las fotos de tus productos.</p>
        </div>
        {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error instanceof Error ? error.message : 'No se pudo cargar la configuración.'}</p>}
        {status && !status.workshop && <p className="text-sm text-muted-foreground">Selecciona el canal de un taller para configurar dónde se guardan sus fotos.</p>}
        {status?.workshop && <div className="grid gap-4 lg:grid-cols-2">
            <Card className={status.connected ? '' : 'border-primary'}>
                <CardHeader>
                    <CardTitle>Sistema {status.connected ? '' : '· en uso'}</CardTitle>
                    <CardDescription>Predeterminado. Tus imágenes se guardan en el servidor del marketplace, con un límite de {gigabytes(status.storageQuotaBytes)}.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                    <StorageUsage status={status} />
                    <p>Las fotos se reducen, se les quita la ubicación GPS y se entregan optimizadas a cada comprador.</p>
                    {status.connected && <Button type="button" variant="outline" onClick={() => setBackToSystem(true)} disabled={busy}>Volver al sistema</Button>}
                </CardContent>
            </Card>
            <Card className={status.connected ? 'border-primary' : ''}>
                <CardHeader>
                    <CardTitle>Mi cuenta de Cloudinary {status.connected ? '· en uso' : ''}</CardTitle>
                    <CardDescription>Las fotos de tus productos se guardan en tu propia cuenta de Cloudinary y consumen su cuota, no la del marketplace.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                    {!status.available && <p role="alert" className="text-destructive">El servidor aún no permite conectar cuentas: falta la clave de cifrado de credenciales (PAYMENT_CREDENTIALS_KEY). Avisa al administrador de la plataforma.</p>}
                    <FailureNotice status={status} />
                    {status.available && status.connected && !editing && <div className="space-y-2">
                        <p><strong>Conectada</strong> · cloud name <span className="font-mono">{status.cloudName}</span></p>
                        <p className="font-mono text-xs text-muted-foreground">API key: {status.apiKey}</p>
                        {status.verifiedAt && <p className="text-xs text-muted-foreground">Verificada el {dateTime(status.verifiedAt)}</p>}
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" variant="outline" onClick={() => setEditing(true)} disabled={busy}>Cambiar credenciales</Button>
                            <Button type="button" variant="destructive" onClick={() => setConfirmDisconnect(true)} disabled={busy} data-cloudinary-disconnect>Desconectar</Button>
                        </div>
                    </div>}
                    {status.available && (!status.connected || editing) && <form className="space-y-4" onSubmit={save}>
                        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                            <li><strong>Solo las fotos de productos</strong> van a tu cuenta. El logo, los QR de cobro, el fondo de tu tienda y las fotos de tu personal siguen en el sistema.</li>
                            <li>Al conectar la cuenta, las fotos de tus productos actuales pasan a ella y liberan tu espacio del sistema. Las nuevas se suben primero al sistema y pasan a tu cuenta al asignarlas a un producto.</li>
                            <li>Si tu cuenta falla (cuota agotada, clave cambiada…), las fotos se quedan en el sistema y te avisamos aquí.</li>
                        </ul>
                        <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                            <li>Entra a <a className="underline" href="https://console.cloudinary.com/settings/api-keys" target="_blank" rel="noreferrer">Cloudinary → Settings → API Keys</a> con la cuenta del taller.</li>
                            <li>Copia el <strong>cloud name</strong>, la <strong>API key</strong> y el <strong>API secret</strong> y pégalos aquí.</li>
                            <li>Pulsa «Verificar y conectar»: comprobamos la cuenta con Cloudinary y guardamos el secreto cifrado. No se vuelve a mostrar.</li>
                        </ol>
                        <label className="block">Cloud name<input name="cloudName" required autoComplete="off" spellCheck={false} defaultValue={editing ? status.cloudName ?? '' : ''} className={`${inputClass} font-mono`} /></label>
                        <label className="block">API key<input name="apiKey" required inputMode="numeric" autoComplete="off" spellCheck={false} defaultValue={editing ? status.apiKey ?? '' : ''} className={`${inputClass} font-mono`} /></label>
                        <label className="block">API secret<input name="apiSecret" required type="password" autoComplete="new-password" spellCheck={false} className={`${inputClass} font-mono`} /></label>
                        <label className="flex items-start gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-2 text-xs">
                            <input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} className="mt-0.5" />
                            <span>Entiendo que, si borro mi cuenta de Cloudinary o se agota su cuota, las fotos guardadas en ella dejarán de verse en la tienda.</span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                            <Button type="submit" disabled={busy || !accepted}>{busy ? 'Verificando con Cloudinary…' : 'Verificar y conectar'}</Button>
                            {editing && <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={busy}>Cancelar</Button>}
                        </div>
                    </form>}
                </CardContent>
            </Card>
        </div>}
        <ConfirmDialog
            open={backToSystem}
            onOpenChange={setBackToSystem}
            title="Primero desconecta Cloudinary"
            description="Para volver al almacenamiento del sistema, primero desconecta tu cuenta de Cloudinary. Después, las fotos nuevas se guardarán en el sistema."
            confirmLabel="Desconectar Cloudinary"
            onConfirm={() => { setBackToSystem(false); setConfirmDisconnect(true); }}
        />
        <ConfirmDialog
            open={confirmDisconnect}
            onOpenChange={setConfirmDisconnect}
            title="Desconectar Cloudinary"
            description="Las fotos nuevas se guardarán en el sistema. Las que ya están en tu Cloudinary se seguirán viendo mientras exista tu cuenta."
            confirmLabel={busy ? 'Desconectando…' : 'Desconectar'}
            variant="destructive"
            busy={busy}
            onConfirm={disconnect}
        />
    </div>;
}

export const imageStorageRoute: DashboardRouteDefinition = {
    path: '/image-storage',
    loader: () => ({ breadcrumb: 'Imágenes' }),
    component: ImageStoragePage,
};

/**
 * «Imágenes» en la sección Multivendedor, que define otro plugin. Un `navMenuItem` en la ruta se descarta si esta
 * extensión se registra antes que la sección; los modificadores se aplican cuando ya existen todas.
 */
export function addImageStorageMenuItem<T extends { sections: Array<{ id: string; items?: Array<{ id: string }> }> }>(config: T): T {
    return {
        ...config,
        sections: config.sections.map(section => section.id !== 'multivendor' || !section.items || section.items.some(item => item.id === 'image-storage')
            ? section
            : { ...section, items: [...section.items, { id: 'image-storage', title: 'Imágenes', url: '/image-storage', icon: Images, requiresPermission: 'UpdateSeller' }] }),
    };
}

/** Alerta del dashboard desde el 80 % del cupo de imágenes del sistema, sin Cloudinary conectado (ECOMM-105). */
export const storageQuotaAlert: DashboardAlertDefinition<CloudinaryStatus | null> = {
    id: 'seller-image-storage-quota',
    title: data => data && usage(data) >= 1 ? 'Sin espacio para imágenes' : 'Te queda poco espacio para imágenes',
    description: data => data
        ? `Usas ${gigabytes(data.storageUsedBytes)} de ${gigabytes(data.storageQuotaBytes)}. Conecta tu cuenta de Cloudinary en Multivendedor → Imágenes para guardar ahí las fotos de tus productos.`
        : '',
    severity: data => data && usage(data) >= 1 ? 'error' : 'warning',
    check: async () => {
        try { return ((await api.query(statusQuery)) as { currentSellerCloudinary: CloudinaryStatus }).currentSellerCloudinary; }
        catch { return null; }
    },
    shouldShow: data => Boolean(data?.workshop && !data.connected && usage(data) >= 0.8),
    recheckInterval: 300_000,
};

/** Alerta del dashboard cuando la cuenta del taller falló: las fotos se están guardando en el sistema. */
export const cloudinaryFailureAlert: DashboardAlertDefinition<CloudinaryStatus | null> = {
    id: 'seller-cloudinary-failure',
    title: 'Tu cuenta de Cloudinary tiene un problema',
    description: data => `Las fotos de productos se están guardando en el sistema. Cloudinary respondió: «${data?.lastError ?? ''}». Revísala en Multivendedor → Imágenes.`,
    severity: 'warning',
    check: async () => {
        try { return ((await api.query(statusQuery)) as { currentSellerCloudinary: CloudinaryStatus }).currentSellerCloudinary; }
        catch { return null; }
    },
    shouldShow: data => Boolean(data?.connected && data.lastError),
    recheckInterval: 300_000,
};
