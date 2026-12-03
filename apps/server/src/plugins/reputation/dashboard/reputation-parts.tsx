import { Badge, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@vendure/dashboard';
import { Ban, CheckCircle2, CircleSlash, ShieldAlert } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { STRIKE_TEXT_LIMITS, validateStrikeText } from '../reputation-rules';
import { dateTime, type Category, type Strike } from './reputation-api';

/** Tres casillas, una por strike, más el texto: la reputación no depende solo del color. */
export function StrikeMeter({ active, max, blocked, size = 'md' }: { active: number; max: number; blocked: boolean; size?: 'md' | 'lg' }) {
    const tone = blocked ? 'bg-destructive' : active >= max - 1 && active > 0 ? 'bg-orange-500' : 'bg-amber-400';
    const box = size === 'lg' ? 'h-3 w-10' : 'h-2 w-6';
    return <span className="inline-flex items-center gap-2" data-strike-meter={active}>
        <span className="inline-flex gap-1" aria-hidden="true">
            {Array.from({ length: max }, (_, index) => <span key={index} className={`${box} rounded-sm ${index < active ? tone : 'bg-muted-foreground/20'}`} />)}
        </span>
        <span className={`text-xs font-medium tabular-nums ${blocked ? 'text-destructive' : 'text-muted-foreground'}`}>
            {active} de {max} strikes{blocked ? ' · bloqueado' : ''}
        </span>
    </span>;
}

const STATUS_LABELS: Record<Strike['status'], string> = { ACTIVE: 'Vigente', ANNULLED: 'Anulado', RESOLVED: 'Resuelto' };

export function StrikeList({ strikes, empty, showWorkshop, showCustomer, onAnnul }: {
    strikes: Strike[];
    empty: string;
    showWorkshop?: boolean;
    showCustomer?: boolean;
    onAnnul?: (strike: Strike) => void;
}) {
    if (!strikes.length) return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{empty}</p>;
    return <ul className="space-y-2" data-strike-list>
        {strikes.map(strike => <li key={strike.id} className={`space-y-1.5 rounded-md border p-3 text-sm ${strike.status === 'ACTIVE' ? 'border-destructive/40 bg-destructive/5' : 'bg-muted/30'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                    {strike.status === 'ACTIVE' ? <ShieldAlert className="size-4 text-destructive" aria-hidden="true" /> : strike.status === 'RESOLVED' ? <CheckCircle2 className="size-4 text-muted-foreground" aria-hidden="true" /> : <CircleSlash className="size-4 text-muted-foreground" aria-hidden="true" />}
                    {strike.categoryLabel}
                </span>
                <Badge variant={strike.status === 'ACTIVE' ? 'destructive' : 'outline'}>{STATUS_LABELS[strike.status]}</Badge>
            </div>
            <p className="whitespace-pre-line">{strike.reason}</p>
            <p className="text-xs text-muted-foreground">
                {dateTime(strike.createdAt)}
                {strike.orderCode && <> · pedido <span className="font-mono">{strike.orderCode}</span></>}
                {showWorkshop && <> · {strike.target === 'CUSTOMER' ? 'registrado por' : 'taller'} {strike.workshopName}</>}
                {showCustomer && strike.customerName && <> · cliente {strike.customerName}</>}
            </p>
            {strike.status !== 'ACTIVE' && strike.closedReason && <p className="rounded bg-muted px-2 py-1 text-xs">{STATUS_LABELS[strike.status]} el {dateTime(strike.closedAt)}: {strike.closedReason}</p>}
            {onAnnul && strike.status === 'ACTIVE' && <Button type="button" size="sm" variant="outline" onClick={() => onAnnul(strike)}><Ban className="mr-1 size-4" aria-hidden="true" />Anular strike</Button>}
        </li>)}
    </ul>;
}

/** Modal con un texto obligatorio (motivo, nota): cabecera, cuerpo y pie como los demás del dashboard. */
export function TextDialog({ open, title, description, label, placeholder, confirmLabel, variant = 'default', busy, children, onClose, onConfirm }: {
    open: boolean;
    title: string;
    description: string;
    label: string;
    placeholder: string;
    confirmLabel: string;
    variant?: 'default' | 'destructive';
    busy: boolean;
    children?: ReactNode;
    onClose: () => void;
    onConfirm: (text: string) => void;
}) {
    const id = useId();
    const [value, setValue] = useState('');
    const [error, setError] = useState('');
    useEffect(() => { if (open) { setValue(''); setError(''); } }, [open]);
    const submit = () => {
        const checked = validateStrikeText(value);
        if ('error' in checked) { setError(checked.error); return; }
        onConfirm(checked.value);
    };
    return <Dialog open={open} onOpenChange={next => { if (!next && !busy) onClose(); }}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription>{description}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
                {children}
                <label className="block text-sm font-medium" htmlFor={`${id}-text`}>{label}</label>
                <textarea id={`${id}-text`} rows={4} value={value} maxLength={STRIKE_TEXT_LIMITS.max} placeholder={placeholder} disabled={busy}
                    aria-invalid={Boolean(error)} aria-describedby={`${id}-help`}
                    onChange={event => { setValue(event.target.value); setError(''); }}
                    className="w-full rounded-md border bg-background p-2 text-sm aria-[invalid=true]:border-destructive" />
                <p id={`${id}-help`} className="text-xs text-muted-foreground">{value.trim().length}/{STRIKE_TEXT_LIMITS.max} caracteres · mínimo {STRIKE_TEXT_LIMITS.min}</p>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
                <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
                <Button type="button" variant={variant} disabled={busy} onClick={submit}>{busy ? 'Guardando…' : confirmLabel}</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}

const field = 'mt-1 block h-9 w-full rounded-md border bg-background px-2 text-sm';
// El dashboard usa `appearance: base-select`: en flex la flecha queda a la derecha.
const selectStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' } as const;

/** Modal para registrar un strike: motivo de la lista, descripción y, para un taller, el pedido opcional. */
export function StrikeDialog({ open, title, description, categories, withOrderCode, warning, busy, onClose, onConfirm }: {
    open: boolean;
    title: string;
    description: string;
    categories: Category[];
    withOrderCode?: boolean;
    warning?: string | null;
    busy: boolean;
    onClose: () => void;
    onConfirm: (input: { category: string; reason: string; orderCode?: string }) => void;
}) {
    const id = useId();
    const [category, setCategory] = useState('');
    const [orderCode, setOrderCode] = useState('');
    const [missing, setMissing] = useState(false);
    useEffect(() => { if (open) { setCategory(''); setOrderCode(''); setMissing(false); } }, [open]);
    return <TextDialog open={open} title={title} description={description} label="Qué pasó *" placeholder="Describe el problema con fechas y datos que lo respalden."
        confirmLabel="Registrar strike" variant="destructive" busy={busy} onClose={onClose}
        onConfirm={reason => { if (!category) { setMissing(true); return; } onConfirm({ category, reason, orderCode: orderCode.trim() || undefined }); }}>
        <label className="block text-sm font-medium" htmlFor={`${id}-category`}>Motivo *
            <select id={`${id}-category`} className={field} style={selectStyle} value={category} disabled={busy} aria-invalid={missing || undefined}
                onChange={event => { setCategory(event.target.value); setMissing(false); }}>
                <option value="">Elige el motivo</option>
                {categories.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select>
        </label>
        {missing && <p role="alert" className="text-sm text-destructive">Elige el motivo del strike.</p>}
        {withOrderCode && <label className="block text-sm font-medium" htmlFor={`${id}-order`}>Pedido relacionado (opcional)
            <input id={`${id}-order`} className={`${field} font-mono uppercase`} value={orderCode} maxLength={50} disabled={busy} placeholder="Código del pedido del taller" onChange={event => setOrderCode(event.target.value)} />
        </label>}
        {warning && <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm font-medium text-destructive">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{warning}
        </p>}
    </TextDialog>;
}
