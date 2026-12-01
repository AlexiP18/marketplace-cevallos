import { api, Badge, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useQuery, useQueryClient } from '@vendure/dashboard';
import { FileText, Gavel, MessageSquareWarning, ShieldAlert, Store, UserRound } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { showActionToast } from '../../shared/dashboard/action-toast';
import { STRIKE_TEXT_LIMITS, validateStrikeText } from '../reputation-rules';
import { dateTime, errorText } from './reputation-api';

/** ECOMM-173: caso que decide el GAD Cevallos (reporte de un taller o reclamo de un cliente). */
export type ReputationCaseRow = {
    id: string; createdAt: string; kind: 'REPORT' | 'CLAIM'; status: 'OPEN' | 'DECIDED'; orderCode: string; orderState: string | null;
    orderTotal: number | null; currencyCode: string | null; workshopId: string; workshopName: string; workshopActiveStrikes: number;
    customerId: string; customerName: string; customerEmail: string; customerActiveStrikes: number; customerTotalStrikes: number; customerSuspended: boolean;
    category: string; categoryLabel: string; description: string; requestStrike: boolean; evidence: Record<string, unknown>; hasProof: boolean;
    strikeId: string | null; strikeStatus: string | null; strikeLabel: string | null; decisions: Array<{ code: string; label: string }>;
    decision: string | null; decisionLabel: string | null; decisionNote: string | null; decidedAt: string | null;
};

const CASE = `id createdAt kind status orderCode orderState orderTotal currencyCode workshopId workshopName workshopActiveStrikes customerId customerName customerEmail
    customerActiveStrikes customerTotalStrikes customerSuspended category categoryLabel description requestStrike evidence hasProof strikeId strikeStatus strikeLabel
    decisions { code label } decision decisionLabel decisionNote decidedAt`;
export const casesQuery = `query ReputationCases($status: String) { reputationCases(status: $status) { ${CASE} } }`;
const proofQuery = `query ReputationCaseProof($id: ID!) { reputationCaseProof(id: $id) }`;
const decideMutation = `mutation DecideReputationCase($id: ID!, $decision: String!, $note: String!, $annul: Boolean) { decideReputationCase(id: $id, decision: $decision, note: $note, annulCustomerStrike: $annul) { id } }`;

const money = (cents: unknown, currency: string | null) => typeof cents === 'number'
    ? new Intl.NumberFormat('es-EC', { style: 'currency', currency: currency || 'USD' }).format(cents / 100) : '—';
const STRIKE_STATUS: Record<string, string> = { ACTIVE: 'vigente', ANNULLED: 'anulado', RESOLVED: 'resuelto' };

/** Comprobante copiado al reportar; se carga al pedirlo, porque puede pesar hasta 512 KB. */
function CaseProof({ id, code }: { id: string; code: string }) {
    const proof = useQuery({ queryKey: ['reputation-case-proof', id], queryFn: async () => ((await api.query(proofQuery, { id })) as { reputationCaseProof: string }).reputationCaseProof, retry: false });
    const [url, setUrl] = useState('');
    const data = proof.data ?? '';
    useEffect(() => {
        if (!data) return;
        let revoke = '';
        void fetch(data).then(response => response.blob()).then(blob => { revoke = URL.createObjectURL(blob); setUrl(revoke); });
        return () => { if (revoke) URL.revokeObjectURL(revoke); setUrl(''); };
    }, [data]);
    if (proof.isLoading) return <p className="text-sm text-muted-foreground">Cargando comprobante…</p>;
    if (proof.error || !data) return <p className="text-sm text-muted-foreground">{errorText(proof.error, 'Sin comprobante.')}</p>;
    const pdf = data.startsWith('data:application/pdf');
    return <div className="space-y-2" data-case-proof>
        {url && (pdf
            ? <iframe src={url} title={`Comprobante del pedido ${code}`} className="h-96 w-full rounded-md border bg-white" />
            : <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Comprobante del pedido ${code}`} className="max-h-96 w-full rounded-md border bg-white object-contain" /></a>)}
        {url && <a className="text-sm text-primary underline" href={url} download={`comprobante-${code}.${pdf ? 'pdf' : data.startsWith('data:image/png') ? 'png' : 'jpg'}`}>Descargar comprobante</a>}
    </div>;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
    return <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words text-right font-medium">{children}</dd></div>;
}

/** Decisión final con una nota que ven el taller y el cliente. */
function DecideDialog({ item, onClose }: { item: ReputationCaseRow | null; onClose: () => void }) {
    const id = useId();
    const client = useQueryClient();
    const [decision, setDecision] = useState('');
    const [note, setNote] = useState('');
    const [annul, setAnnul] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { setDecision(''); setNote(''); setAnnul(false); setError(''); }, [item?.id]);
    async function save() {
        if (!item) return;
        if (!decision) { setError('Elige una decisión.'); return; }
        const checked = validateStrikeText(note, 'la decisión del GAD Cevallos');
        if ('error' in checked) { setError(checked.error); return; }
        setBusy(true);
        try {
            await api.mutate(decideMutation, { id: item.id, decision, note: checked.value, annul: decision === 'SELLER_STRIKE' && annul });
            await Promise.all(['reputation-cases', 'reputation-strikes', 'seller-reputations', 'customer-reputations'].map(key => client.invalidateQueries({ queryKey: [key] })));
            showActionToast(`Caso del pedido ${item.orderCode} decidido.`, 'success');
            onClose();
        } catch (cause) { setError(errorText(cause, 'No se pudo guardar la decisión.')); }
        finally { setBusy(false); }
    }
    return <Dialog open={!!item} onOpenChange={next => { if (!next && !busy) onClose(); }}>
        <DialogContent className="sm:max-w-lg" data-decide-case={item?.id}>
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><Gavel className="size-5" aria-hidden="true" />Decidir el caso del pedido <span className="font-mono">{item?.orderCode}</span></DialogTitle>
                <DialogDescription>La decisión es final. El taller y el cliente ven la nota.</DialogDescription>
            </DialogHeader>
            <fieldset className="space-y-2" disabled={busy}>
                <legend className="text-sm font-medium">Decisión *</legend>
                {item?.decisions.map(option => <label key={option.code} className="flex items-start gap-2 rounded-md border p-2 text-sm has-[:checked]:border-primary">
                    <input type="radio" name={`${id}-decision`} className="mt-0.5" value={option.code} checked={decision === option.code} onChange={() => { setDecision(option.code); setError(''); }} />
                    <span>{option.label}
                        {option.code === 'SUSPEND_ACCOUNT' && <span className="block text-xs text-muted-foreground">Se cierran sus sesiones y no podrá ingresar ni comprar hasta que uses «Restituir acceso» en Clientes.</span>}
                        {option.code === 'ANNUL_STRIKE' && <span className="block text-xs text-muted-foreground">El strike deja de contar y queda en el historial como anulado.</span>}
                        {option.code === 'SELLER_STRIKE' && <span className="block text-xs text-muted-foreground">El taller tiene {item.workshopActiveStrikes} de 3 strikes; con el tercero pierde el acceso al panel.</span>}
                    </span>
                </label>)}
                {decision === 'SELLER_STRIKE' && item?.strikeId && item.strikeStatus === 'ACTIVE' && <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-0.5" checked={annul} onChange={event => setAnnul(event.target.checked)} />
                    Anular también el strike que el taller le registró al cliente por este pedido
                </label>}
            </fieldset>
            <label className="block text-sm font-medium" htmlFor={`${id}-note`}>Nota de la decisión *</label>
            <textarea id={`${id}-note`} rows={4} className="w-full rounded-md border bg-background p-2 text-sm" value={note} maxLength={STRIKE_TEXT_LIMITS.max} disabled={busy}
                placeholder="Ej.: el banco confirmó que la transferencia no existe; el comprobante fue adulterado." onChange={event => { setNote(event.target.value); setError(''); }} />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
                <Button type="button" variant={decision === 'SUSPEND_ACCOUNT' || decision === 'SELLER_STRIKE' ? 'destructive' : 'default'} disabled={busy} onClick={() => void save()}>{busy ? 'Guardando…' : 'Guardar decisión'}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}

function CaseCard({ item, onDecide }: { item: ReputationCaseRow; onDecide: () => void }) {
    const [showProof, setShowProof] = useState(false);
    const evidence = item.evidence ?? {};
    const report = item.kind === 'REPORT';
    const mismatch = typeof evidence.amount === 'number' && typeof evidence.orderTotal === 'number' && evidence.amount !== evidence.orderTotal;
    return <li className={`space-y-3 rounded-lg border p-4 ${item.status === 'OPEN' ? 'border-amber-400' : ''}`} data-reputation-case={item.id}>
        <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                    {report ? <ShieldAlert className="size-4 text-destructive" aria-hidden="true" /> : <MessageSquareWarning className="size-4 text-amber-600" aria-hidden="true" />}
                    {report ? `${item.workshopName} reporta a ${item.customerName}` : `${item.customerName} reclama a ${item.workshopName}`}
                </p>
                <p className="text-xs text-muted-foreground">Pedido <span className="font-mono">{item.orderCode}</span> · {dateTime(item.createdAt)} · {item.categoryLabel}</p>
            </div>
            <span className="flex flex-wrap gap-1">
                <Badge variant={report ? 'destructive' : 'secondary'}>{report ? 'Reporte del taller' : 'Reclamo del cliente'}</Badge>
                <Badge variant={item.status === 'OPEN' ? 'outline' : 'secondary'}>{item.status === 'OPEN' ? 'Por decidir' : 'Decidido'}</Badge>
            </span>
        </div>
        <p className="whitespace-pre-line rounded-md bg-muted/50 p-3 text-sm">{item.description}</p>
        <div className="grid gap-3 md:grid-cols-2">
            <dl className="space-y-1 rounded-md border p-3">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground"><UserRound className="size-3.5" aria-hidden="true" />Cliente</p>
                <Fact label="Correo"><span className="break-all">{item.customerEmail}</span></Fact>
                <Fact label="Strikes vigentes">{item.customerActiveStrikes} de 3{item.customerSuspended ? ' · cuenta suspendida' : ''}</Fact>
                <Fact label="Strikes en su historial">{item.customerTotalStrikes}</Fact>
                {item.strikeLabel && <Fact label={`Strike de este pedido (${STRIKE_STATUS[item.strikeStatus ?? ''] ?? '—'})`}>{item.strikeLabel}</Fact>}
            </dl>
            <dl className="space-y-1 rounded-md border p-3">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground"><Store className="size-3.5" aria-hidden="true" />Taller y pedido</p>
                <Fact label="Strikes vigentes del taller">{item.workshopActiveStrikes} de 3</Fact>
                <Fact label="Estado del pedido">{item.orderState ?? '—'}</Fact>
                <Fact label="Total del pedido">{money(item.orderTotal, item.currencyCode)}</Fact>
                {!report && <Fact label="Pide strike al taller">{item.requestStrike ? 'Sí' : 'No'}</Fact>}
            </dl>
        </div>
        {report && <dl className="space-y-1 rounded-md border p-3" data-case-evidence>
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground"><FileText className="size-3.5" aria-hidden="true" />Evidencia del comprobante</p>
            <Fact label="Importe del comprobante">{money(evidence.amount, item.currencyCode)}{mismatch ? ' · no coincide con el pedido' : ''}</Fact>
            <Fact label="Entidad emisora">{String(evidence.institution ?? '—')}</Fact>
            <Fact label="Referencia"><span className="font-mono">{String(evidence.reference ?? '—')}</span></Fact>
            <Fact label="Enviado">{dateTime(evidence.uploadedAt as string | undefined)}{evidence.uploadedBy === 'CUSTOMER' ? ' · por el cliente' : ''}</Fact>
            <Fact label="Rechazado">{dateTime(evidence.reviewedAt as string | undefined)}</Fact>
            <Fact label="Motivo del rechazo">{String(evidence.rejectionReason ?? '—')}</Fact>
            {item.hasProof && <div className="pt-2">
                {showProof ? <CaseProof id={item.id} code={item.orderCode} /> : <Button type="button" size="sm" variant="outline" onClick={() => setShowProof(true)}><FileText className="mr-1 size-4" aria-hidden="true" />Ver comprobante</Button>}
            </div>}
        </dl>}
        {item.status === 'DECIDED'
            ? <p className="rounded-md border border-emerald-500/40 bg-emerald-500/5 p-3 text-sm"><span className="font-medium">{item.decisionLabel}</span> · {dateTime(item.decidedAt)}<span className="mt-1 block whitespace-pre-line text-muted-foreground">{item.decisionNote}</span></p>
            : <div className="flex justify-end"><Button type="button" onClick={onDecide}><Gavel className="mr-1 size-4" aria-hidden="true" />Decidir</Button></div>}
    </li>;
}

/** Pestaña «Casos» del GAD Cevallos: reportes y reclamos, los abiertos primero. */
export function CasesTab() {
    const [status, setStatus] = useState<'OPEN' | 'DECIDED'>('OPEN');
    const [deciding, setDeciding] = useState<ReputationCaseRow | null>(null);
    const list = useQuery({
        queryKey: ['reputation-cases', status],
        queryFn: async () => ((await api.query(casesQuery, { status })) as { reputationCases: ReputationCaseRow[] }).reputationCases,
    });
    const items = list.data ?? [];
    return <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Los talleres reportan a un cliente al rechazar su comprobante y los clientes reclaman a un taller. Revisa la evidencia y toma la decisión final.</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Estado de los casos">
            {(['OPEN', 'DECIDED'] as const).map(value => <Button key={value} type="button" size="sm" variant={status === value ? 'default' : 'outline'} aria-pressed={status === value} onClick={() => setStatus(value)}>
                {value === 'OPEN' ? 'Por decidir' : 'Decididos'}
            </Button>)}
        </div>
        {list.isLoading ? <p>Cargando…</p> : list.error ? <p role="alert" className="text-destructive">{errorText(list.error, 'No se pudieron cargar los casos.')}</p>
            : !items.length ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{status === 'OPEN' ? 'No hay casos por decidir.' : 'Aún no hay casos decididos.'}</p>
                : <ul className="space-y-3">{items.map(item => <CaseCard key={item.id} item={item} onDecide={() => setDeciding(item)} />)}</ul>}
        <DecideDialog item={deciding} onClose={() => setDeciding(null)} />
    </div>;
}
