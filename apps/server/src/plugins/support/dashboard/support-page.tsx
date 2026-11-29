import { api, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, type DashboardRouteDefinition, useAuth, useQuery, useQueryClient } from '@vendure/dashboard';
import { ArrowDown, ArrowUp, Eye, EyeOff, LifeBuoy, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { hasSupportContact, SUPPORT_LIMITS, type SupportAudience, validateContactInput, validateFaqInput } from '../support-rules';
import { useActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';

type Faq = { id: string; audience: SupportAudience; category: string; question: string; answer: string; position: number; published: boolean };
type Contact = { email: string | null; phone: string | null; whatsapp: string | null; hours: string | null };

const readQuery = `query SupportCenter { supportContact { email phone whatsapp hours } }`;
const listQuery = `query SupportFaqList { supportFaqList { id audience category question answer position published } }`;
const createMutation = `mutation CreateSupportFaq($input: SupportFaqInput!) { createSupportFaq(input: $input) { id } }`;
const updateMutation = `mutation UpdateSupportFaq($id: ID!, $input: SupportFaqInput!) { updateSupportFaq(id: $id, input: $input) { id } }`;
const deleteMutation = `mutation DeleteSupportFaq($id: ID!) { deleteSupportFaq(id: $id) }`;
const moveMutation = `mutation MoveSupportFaq($id: ID!, $direction: SupportFaqMove!) { moveSupportFaq(id: $id, direction: $direction) { id } }`;
const contactMutation = `mutation UpdateSupportContact($input: SupportContactInput!) { updateSupportContact(input: $input) { email } }`;

const AUDIENCES: Record<SupportAudience, string> = { BUYER: 'Compradores (tienda)', SELLER: 'Talleres y almacenes (dashboard)' };
const field = 'mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm';
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);

function ContactEditor({ contact, onSaved }: { contact: Contact | null; onSaved: () => Promise<unknown> }) {
    const [draft, setDraft] = useState<Contact>({ email: '', phone: '', whatsapp: '', hours: '' });
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    useEffect(() => { setDraft({ email: contact?.email ?? '', phone: contact?.phone ?? '', whatsapp: contact?.whatsapp ?? '', hours: contact?.hours ?? '' }); }, [contact]);
    async function save(event: FormEvent) {
        event.preventDefault();
        setMessage(''); setFailure('');
        const { error } = validateContactInput(draft);
        if (error) { setFailure(error); return; }
        setBusy(true);
        try { await api.mutate(contactMutation, { input: draft }); await onSaved(); setMessage('Contactos guardados.'); }
        catch (cause) { setFailure(reason(cause, 'No se pudieron guardar los contactos.')); }
        finally { setBusy(false); }
    }
    const set = (key: keyof Contact) => (event: { target: { value: string } }) => setDraft(current => ({ ...current, [key]: event.target.value }));
    return <Card>
        <CardHeader>
            <CardTitle>Contactos de soporte técnico</CardTitle>
            <CardDescription>Se muestran en la página «Ayuda y soporte» de la tienda. Deja vacío lo que no uses.</CardDescription>
        </CardHeader>
        <CardContent>
            {!hasSupportContact(contact) && <p className="mb-4 rounded-md border border-amber-500/50 bg-amber-500/10 p-2 text-xs">Sin correo, teléfono ni WhatsApp: la tienda no muestra la sección de contactos.</p>}
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
                <label className="text-sm">Correo<input type="email" autoComplete="off" placeholder="soporte@calzarte.ec" maxLength={SUPPORT_LIMITS.emailMax} className={field} value={draft.email ?? ''} onChange={set('email')} /></label>
                <label className="text-sm">Teléfono (celular o fijo)<input type="tel" inputMode="tel" placeholder="03 274 1234" className={field} value={draft.phone ?? ''} onChange={set('phone')} /></label>
                <label className="text-sm">WhatsApp (celular)<input type="tel" inputMode="tel" placeholder="096 264 6958" className={field} value={draft.whatsapp ?? ''} onChange={set('whatsapp')} /></label>
                <label className="text-sm">Horario de atención<input placeholder="Lunes a viernes, 08:00 a 17:00" maxLength={SUPPORT_LIMITS.hoursMax} className={field} value={draft.hours ?? ''} onChange={set('hours')} /></label>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contactos'}</Button>
                </div>
            </form>
        </CardContent>
    </Card>;
}

type Draft = { id?: string; audience: SupportAudience; category: string; question: string; answer: string; published: boolean };

function FaqForm({ draft, onCancel, onSaved }: { draft: Draft; onCancel: () => void; onSaved: () => Promise<unknown> }) {
    const [value, setValue] = useState(draft);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState('');
    useActionToast(failure, setFailure, 'error');
    async function save(event: FormEvent) {
        event.preventDefault();
        setFailure('');
        const { error } = validateFaqInput(value);
        if (error) { setFailure(error); return; }
        setBusy(true);
        try {
            const input = { audience: value.audience, category: value.category, question: value.question, answer: value.answer, published: value.published };
            await (value.id ? api.mutate(updateMutation, { id: value.id, input }) : api.mutate(createMutation, { input }));
            await onSaved();
        } catch (cause) { setFailure(reason(cause, 'No se pudo guardar la pregunta.')); setBusy(false); }
    }
    return <form className="space-y-3 rounded-md border p-4" onSubmit={save}>
        <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Para<select className={field} style={{ display: 'flex' }} value={value.audience} onChange={event => setValue(current => ({ ...current, audience: event.target.value as SupportAudience }))}>
                {Object.entries(AUDIENCES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select></label>
            <label className="text-sm">Tema<input className={field} maxLength={SUPPORT_LIMITS.categoryMax} placeholder="Pagos" value={value.category} onChange={event => setValue(current => ({ ...current, category: event.target.value }))} /></label>
        </div>
        <label className="block text-sm">Pregunta<input className={field} maxLength={SUPPORT_LIMITS.questionMax} value={value.question} onChange={event => setValue(current => ({ ...current, question: event.target.value }))} /></label>
        <label className="block text-sm">Respuesta ({value.answer.length}/{SUPPORT_LIMITS.answerMax})<textarea className={`${field} min-h-28`} maxLength={SUPPORT_LIMITS.answerMax} value={value.answer} onChange={event => setValue(current => ({ ...current, answer: event.target.value }))} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.published} onChange={event => setValue(current => ({ ...current, published: event.target.checked }))} />Publicada</label>
        <div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar pregunta'}</Button><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancelar</Button></div>
    </form>;
}

function FaqEditor() {
    const client = useQueryClient();
    const { data, error, isLoading } = useQuery({ queryKey: ['support-faq-list'], queryFn: () => api.query(listQuery) as Promise<{ supportFaqList: Faq[] }> });
    const [audience, setAudience] = useState<SupportAudience>('BUYER');
    const [editing, setEditing] = useState<Draft | null>(null);
    const [busy, setBusy] = useState(false);
    const [faqToDelete, setFaqToDelete] = useState<Faq | null>(null);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');
    const refresh = async () => { setEditing(null); await client.invalidateQueries({ queryKey: ['support-faq-list'] }); await client.invalidateQueries({ queryKey: ['support-center'] }); };
    const run = async (action: () => Promise<unknown>, successMessage: string) => {
        setMessage(''); setFailure(''); setBusy(true);
        try { await action(); await refresh(); setMessage(successMessage); }
        catch (cause) { setFailure(reason(cause, 'No se pudo actualizar la pregunta.')); }
        finally { setBusy(false); }
    };
    const faqs = (data?.supportFaqList ?? []).filter(faq => faq.audience === audience);
    return <Card>
        <CardHeader>
            <CardTitle>Preguntas frecuentes</CardTitle>
            <CardDescription>Las de compradores y las de talleres se publican en «Ayuda y soporte» de la tienda. Las ocultas no se muestran.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Público">
                {(Object.keys(AUDIENCES) as SupportAudience[]).map(code => <Button key={code} type="button" variant={audience === code ? 'default' : 'outline'} aria-pressed={audience === code} disabled={busy} onClick={() => { setAudience(code); setEditing(null); }}>{AUDIENCES[code]}</Button>)}
                <Button type="button" variant="outline" className="ml-auto" disabled={busy} onClick={() => setEditing({ audience, category: '', question: '', answer: '', published: true })}><Plus className="mr-1 size-4" aria-hidden="true" />Nueva pregunta</Button>
            </div>
            {editing && !editing.id && <FaqForm draft={editing} onCancel={() => setEditing(null)} onSaved={refresh} />}
            {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
            {error && <p role="alert" className="text-sm text-destructive">{reason(error, 'No se pudieron cargar las preguntas.')}</p>}
            {!isLoading && !faqs.length && <p className="text-sm text-muted-foreground">No hay preguntas para este público.</p>}
            <ol className="space-y-2">
                {faqs.map((faq, index) => editing?.id === faq.id
                    ? <li key={faq.id}><FaqForm draft={editing} onCancel={() => setEditing(null)} onSaved={refresh} /></li>
                    : <li key={faq.id} className={`rounded-md border p-3 text-sm ${faq.published ? '' : 'opacity-70'}`}>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-xs text-muted-foreground">{faq.category}{faq.published ? '' : ' · Oculta'}</p>
                                <p className="font-medium">{faq.question}</p>
                                <p className="line-clamp-2 whitespace-pre-line text-muted-foreground">{faq.answer}</p>
                            </div>
                            <div className="flex flex-wrap gap-1">
                                <Button type="button" size="sm" variant="ghost" disabled={busy || index === 0} aria-label={`Subir «${faq.question}»`} onClick={() => void run(() => api.mutate(moveMutation, { id: faq.id, direction: 'UP' }), 'Orden actualizado.')}><ArrowUp className="size-4" aria-hidden="true" /></Button>
                                <Button type="button" size="sm" variant="ghost" disabled={busy || index === faqs.length - 1} aria-label={`Bajar «${faq.question}»`} onClick={() => void run(() => api.mutate(moveMutation, { id: faq.id, direction: 'DOWN' }), 'Orden actualizado.')}><ArrowDown className="size-4" aria-hidden="true" /></Button>
                                <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`${faq.published ? 'Ocultar' : 'Publicar'} «${faq.question}»`} onClick={() => void run(() => api.mutate(updateMutation, { id: faq.id, input: { audience: faq.audience, category: faq.category, question: faq.question, answer: faq.answer, published: !faq.published } }), faq.published ? 'Pregunta ocultada.' : 'Pregunta publicada.')}>{faq.published ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}</Button>
                                <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`Editar «${faq.question}»`} onClick={() => setEditing({ ...faq })}><Pencil className="size-4" aria-hidden="true" /></Button>
                                <Button type="button" size="sm" variant="ghost" disabled={busy} aria-label={`Eliminar «${faq.question}»`} onClick={() => setFaqToDelete(faq)}><Trash2 className="size-4" aria-hidden="true" /></Button>
                            </div>
                        </div>
                    </li>)}
            </ol>
        </CardContent>
        <ConfirmDialog
            open={Boolean(faqToDelete)}
            onOpenChange={open => { if (!open) setFaqToDelete(null); }}
            title="Eliminar pregunta"
            description={faqToDelete ? `¿Eliminar la pregunta «${faqToDelete.question}»?` : ''}
            confirmLabel={busy ? 'Eliminando…' : 'Eliminar'}
            variant="destructive"
            busy={busy}
            onConfirm={async () => {
                if (!faqToDelete) return;
                const target = faqToDelete;
                await run(() => api.mutate(deleteMutation, { id: target.id }), 'Pregunta eliminada.');
                setFaqToDelete(null);
            }}
        />
    </Card>;
}

/**
 * Ayuda y soporte (ECOMM-85): el superadministrador edita las preguntas frecuentes y los contactos de soporte técnico.
 * ECOMM-139: solo el superadministrador ve esta sección; los almacenes no la tienen en el menú.
 */
function SupportPage() {
    const { channels } = useAuth();
    const client = useQueryClient();
    const superadmin = isSuperadmin(channels);
    const { data, error, isLoading } = useQuery({ queryKey: ['support-center'], enabled: superadmin, queryFn: () => api.query(readQuery) as Promise<{ supportContact: Contact | null }> });
    if (!superadmin) return <p className="p-6 text-sm text-muted-foreground">Esta sección la gestiona el administrador de la plataforma.</p>;
    return <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
        <header className="flex items-start gap-3">
            <LifeBuoy className="mt-1 size-6 text-muted-foreground" aria-hidden="true" />
            <div>
                <h1 className="text-2xl font-semibold">Ayuda y soporte</h1>
                <p className="mt-1 text-sm text-muted-foreground">Edita las preguntas frecuentes de la tienda y de los almacenes, y los contactos de soporte técnico.</p>
            </div>
        </header>
        {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{reason(error, 'No se pudo cargar la ayuda.')}</p>}
        {data && <>
            <ContactEditor contact={data.supportContact ?? null} onSaved={() => client.invalidateQueries({ queryKey: ['support-center'] })} />
            <FaqEditor />
        </>}
    </div>;
}

export const supportRoute: DashboardRouteDefinition = {
    path: '/support',
    navMenuItem: { sectionId: 'multivendor', id: 'support-center', title: 'Ayuda y soporte', icon: LifeBuoy, requiresPermission: 'SuperAdmin' },
    loader: () => ({ breadcrumb: 'Ayuda y soporte' }),
    component: SupportPage,
};
