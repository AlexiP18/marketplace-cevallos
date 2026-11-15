import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { type FormEvent, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { SellerLogoPicker, type SellerLogo } from './seller-logo-picker';

type Option = { code: string; name: string };
type Wallet = { wallet: string; name: string; qr: SellerLogo };
type Data = { digitalWalletOptions: Option[]; currentSellerDigitalWallets: Wallet[] };

const query = `query SellerDigitalWallets { digitalWalletOptions { code name } currentSellerDigitalWallets { wallet name qr { id preview } } }`;
const saveMutation = `mutation SetSellerDigitalWallets($wallets: [SellerDigitalWalletInput!]!) { setCurrentSellerDigitalWallets(wallets: $wallets) { wallet } }`;

type PayPalStatus = { available: boolean; configured: boolean; clientId: string | null; environment: 'sandbox' | 'live' | null; verifiedAt: string | null };
const payPalQuery = `query SellerPayPal { currentSellerPayPal { available configured clientId environment verifiedAt } }`;
const savePayPal = `mutation SetSellerPayPal($input: SellerPayPalInput!) { setCurrentSellerPayPal(input: $input) { configured } }`;
const removePayPal = `mutation RemoveSellerPayPal { removeCurrentSellerPayPal { configured } }`;
const inputClass = 'mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm';
/** El cliente GraphQL del dashboard antepone un prefijo técnico; al taller solo le sirve el motivo. */
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);

/** Conexión guiada del PayPal propio del taller: se verifica con PayPal antes de guardar y el secreto no vuelve a mostrarse. */
function SellerPayPalCard() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const key = ['seller-paypal', activeChannel?.id];
    const { data, error, isLoading } = useQuery({ queryKey: key, queryFn: () => api.query(payPalQuery) as Promise<{ currentSellerPayPal: PayPalStatus }> });
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    const status = data?.currentSellerPayPal;

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(savePayPal, { input: { clientId: String(form.get('clientId') || ''), clientSecret: String(form.get('clientSecret') || ''), environment: String(form.get('environment') || 'sandbox') } });
            await client.invalidateQueries({ queryKey: key });
            setEditing(false);
            setMessage('PayPal verificado y conectado. Tus compradores ya pueden pagarte con PayPal.');
        } catch (cause) {
            setFailure(reason(cause, 'No se pudo conectar PayPal.'));
        } finally { setBusy(false); }
    }

    async function disconnect() {
        if (!window.confirm('¿Desconectar PayPal? Tus compradores dejarán de ver PayPal como forma de pago.')) return;
        setBusy(true); setMessage(''); setFailure('');
        try { await api.mutate(removePayPal, {}); await client.invalidateQueries({ queryKey: key }); setMessage('PayPal desconectado.'); }
        catch (cause) { setFailure(reason(cause, 'No se pudo desconectar PayPal.')); }
        finally { setBusy(false); }
    }

    return <Card>
        <CardHeader>
            <CardTitle>PayPal</CardTitle>
            <CardDescription>Cobra con PayPal directamente en tu cuenta. El sistema confirma cada pago con PayPal antes de darlo por pagado.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
            {isLoading && <p className="text-muted-foreground">Cargando…</p>}
            {error && <p role="alert" className="text-destructive">{error instanceof Error ? error.message : 'No se pudo cargar PayPal.'}</p>}
            {status && !status.available && <p role="alert" className="text-destructive">El servidor aún no permite conectar PayPal: falta la clave de cifrado de credenciales (PAYMENT_CREDENTIALS_KEY). Avisa al administrador de la plataforma.</p>}
            {status?.available && status.configured && !editing && <div className="space-y-2">
                <p><strong>Conectado</strong> · {status.environment === 'live' ? 'Cobros reales (live)' : 'Pruebas (sandbox)'}</p>
                <p className="font-mono text-xs text-muted-foreground">Client ID: {status.clientId}</p>
                {status.verifiedAt && <p className="text-xs text-muted-foreground">Verificado el {new Date(status.verifiedAt).toLocaleString('es-EC')}</p>}
                {status.environment === 'sandbox' && <p className="rounded-md border border-amber-500/50 bg-amber-500/10 p-2 text-xs">Estás en modo de pruebas: los compradores no podrán pagarte con dinero real hasta que conectes credenciales live.</p>}
                <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setEditing(true)} disabled={busy}>Cambiar credenciales</Button><Button type="button" variant="outline" onClick={disconnect} disabled={busy}>Desconectar</Button></div>
            </div>}
            {status?.available && (!status.configured || editing) && <form className="space-y-4" onSubmit={save}>
                <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                    <li>Necesitas una cuenta PayPal <strong>Business</strong> a nombre del taller.</li>
                    <li>Entra a <a className="underline" href="https://developer.paypal.com/dashboard/applications" target="_blank" rel="noreferrer">developer.paypal.com → Apps &amp; Credentials</a> con esa cuenta.</li>
                    <li>Elige <strong>Sandbox</strong> para probar o <strong>Live</strong> para cobros reales y crea una app de tipo Merchant (o abre la «Default Application»).</li>
                    <li>Copia el <strong>Client ID</strong> y el <strong>Secret</strong> de esa app, pégalos aquí y elige el mismo entorno.</li>
                    <li>Pulsa «Verificar y guardar»: comprobamos las credenciales con PayPal y guardamos el Secret cifrado. No se vuelve a mostrar.</li>
                </ol>
                <label className="block">Entorno<select name="environment" defaultValue={status.environment ?? 'sandbox'} className={inputClass}><option value="sandbox">Pruebas (sandbox)</option><option value="live">Cobros reales (live)</option></select></label>
                <label className="block">Client ID<input name="clientId" required autoComplete="off" spellCheck={false} defaultValue={editing ? status.clientId ?? '' : ''} className={`${inputClass} font-mono`} /></label>
                <label className="block">Secret<input name="clientSecret" required type="password" autoComplete="new-password" spellCheck={false} className={`${inputClass} font-mono`} /></label>
                <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? 'Verificando con PayPal…' : 'Verificar y guardar'}</Button>{editing && <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={busy}>Cancelar</Button>}</div>
            </form>}
            {message && <p role="status" className="text-muted-foreground">{message}</p>}
            {failure && <p role="alert" className="text-destructive">{failure}</p>}
        </CardContent>
    </Card>;
}

function DigitalWalletsPage() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const { data, error, isLoading } = useQuery({ queryKey: ['seller-digital-wallets', activeChannel?.id], queryFn: () => api.query(query) as Promise<Data> });
    const [selected, setSelected] = useState<Record<string, SellerLogo | null>>({});
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');

    useEffect(() => {
        if (data) setSelected(Object.fromEntries(data.currentSellerDigitalWallets.map(wallet => [wallet.wallet, wallet.qr])));
    }, [data]);

    async function save() {
        setBusy(true); setMessage(''); setFailure('');
        try {
            const wallets = Object.entries(selected).flatMap(([wallet, qr]) => (qr ? [{ wallet, qrAssetId: qr.id }] : []));
            await api.mutate(saveMutation, { wallets });
            await client.invalidateQueries({ queryKey: ['seller-digital-wallets', activeChannel?.id] });
            setMessage('QR guardados.');
        } catch (cause) {
            setFailure(reason(cause, 'No se pudieron guardar los QR.'));
        } finally {
            setBusy(false);
        }
    }

    if (isLoading) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
    if (error || !data) return <p role="alert" className="p-6 text-sm text-destructive">{error instanceof Error ? error.message : 'No se pudieron cargar los cobros con QR.'}</p>;
    return <div className="mx-auto max-w-3xl space-y-4 p-4">
        <SellerPayPalCard />
        <Card>
            <CardHeader>
                <CardTitle>Billeteras digitales (QR)</CardTitle>
                <CardDescription>
                    Sube el código QR estático de cada billetera digital con la que cobras. El comprador verá el QR y el importe de tu parte del pedido,
                    pagará desde su billetera y adjuntará el comprobante, que validas en Bodega → Pagos y despacho. El QR no confirma el pago por sí solo.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {data.digitalWalletOptions.map(option => (
                    <SellerLogoPicker key={option.code} label={`QR de ${option.name}`} value={selected[option.code] ?? null} onChange={qr => setSelected(current => ({ ...current, [option.code]: qr }))} />
                ))}
                <div className="flex flex-wrap items-center gap-3">
                    <Button type="button" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button>
                    {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
                    {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
                </div>
            </CardContent>
        </Card>
    </div>;
}

export const digitalWalletsRoute: DashboardRouteDefinition = {
    path: '/digital-wallets',
    navMenuItem: { sectionId: 'multivendor', id: 'digital-wallets', title: 'Cobros', icon: Wallet, requiresPermission: 'UpdateSeller' },
    loader: () => ({ breadcrumb: 'Cobros' }),
    component: DigitalWalletsPage,
};
