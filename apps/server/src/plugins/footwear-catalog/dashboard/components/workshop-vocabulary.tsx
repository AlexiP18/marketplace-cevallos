import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useQuery } from '@vendure/dashboard';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { showActionToast } from '../../../shared/dashboard/action-toast';
import {
    buildVocabulary, DEFAULT_SIZE_RANGES, KIND_NOUN, LABEL_MAX, optionsOf, rangeLabel, SIZE_LIMITS, sizeRangeError,
    type SizeRange, type VocabularyKind, type VocabularyOption, type WorkshopVocabularyValue,
} from '../../catalog-vocabulary';

const valuesQuery = `query WorkshopCatalogValues { workshopCatalogValues { id kind value label sizeFrom sizeTo } }`;
const saveMutation = `mutation SaveWorkshopCatalogValue($input: SaveWorkshopCatalogValueInput!) { saveWorkshopCatalogValue(input: $input) { id kind value label sizeFrom sizeTo } }`;
const deleteMutation = `mutation DeleteWorkshopCatalogValue($id: ID!) { deleteWorkshopCatalogValue(id: $id) }`;
export const WORKSHOP_VOCABULARY_KEY = ['workshop-catalog-values'] as const;

/** ECOMM-186: estilos, suelas, capelladas y rangos de talla del taller activo (comunes más los propios). */
export function useWorkshopVocabulary() {
    const query = useQuery({
        queryKey: WORKSHOP_VOCABULARY_KEY,
        queryFn: () => api.query(valuesQuery) as Promise<{ workshopCatalogValues: WorkshopVocabularyValue[] }>,
        staleTime: 60_000,
    });
    const vocabulary = useMemo(() => buildVocabulary(query.data?.workshopCatalogValues ?? []), [query.data]);
    return { vocabulary, isLoading: query.isLoading };
}

const TITLES: Record<VocabularyKind, string> = { ESTILO: 'Estilos', SUELA: 'Suelas', CAPELLADA: 'Capelladas', RANGO_TALLA: 'Rangos de talla' };
/** Concordancia de género: «la suela agregada», «el estilo agregado». */
const feminine = (kind: VocabularyKind) => kind === 'SUELA' || kind === 'CAPELLADA';
const inputClass = 'h-9 w-full min-w-0 rounded-md border bg-background px-3 text-sm';
const sizeClass = 'h-9 w-full min-w-0 rounded-md border bg-background px-2 text-right text-sm';

type Draft = { label: string; from: string; to: string };
const emptyDraft: Draft = { label: '', from: '', to: '' };
const toInt = (value: string) => value.trim() === '' ? NaN : Number(value);

/**
 * Botón «Administrar» y diálogo para agregar, renombrar o quitar los valores propios del taller. Los comunes no se
 * cambian, salvo el desde/hasta de los rangos de talla. Ningún otro taller ve estos valores.
 */
export function WorkshopVocabularyManager({ kind, disabled }: { kind: VocabularyKind; disabled?: boolean }) {
    const [open, setOpen] = useState(false);
    return <>
        <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2" disabled={disabled} onClick={() => setOpen(true)}>
            <Settings2 className="size-4" aria-hidden="true" />Administrar<span className="sr-only"> {TITLES[kind].toLowerCase()}</span>
        </Button>
        {open && <VocabularyDialog kind={kind} onClose={() => setOpen(false)} />}
    </>;
}

function VocabularyDialog({ kind, onClose }: { kind: VocabularyKind; onClose: () => void }) {
    const { vocabulary, isLoading } = useWorkshopVocabulary();
    const client = useQueryClient();
    const [draft, setDraft] = useState<Draft>(emptyDraft);
    const [editing, setEditing] = useState<{ key: string; draft: Draft } | null>(null);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const isRange = kind === 'RANGO_TALLA';
    const options = optionsOf(vocabulary, kind) as Array<VocabularyOption & Partial<SizeRange>>;

    async function run(key: string, action: () => Promise<unknown>, done: string) {
        setBusy(key);
        setError('');
        try {
            await action();
            await client.invalidateQueries({ queryKey: WORKSHOP_VOCABULARY_KEY });
            showActionToast(done, 'success');
            return true;
        } catch (failure) {
            setError(failure instanceof Error ? failure.message.replace(/^.*?:\s(?=[A-ZÁÉÍÓÚ«])/, '') : 'No se pudo guardar.');
            return false;
        } finally {
            setBusy('');
        }
    }

    const localError = (value: Draft) => !value.label.trim() ? 'Escribe un nombre.' : isRange ? sizeRangeError(toInt(value.from), toInt(value.to)) : undefined;

    async function add(event: FormEvent) {
        event.preventDefault();
        // El diálogo va en un portal, pero React propaga el envío al formulario del producto: se detiene aquí.
        event.stopPropagation();
        const problem = localError(draft);
        if (problem) { setError(problem); return; }
        const ok = await run('new', () => api.mutate(saveMutation, { input: { kind, label: draft.label, ...(isRange ? { sizeFrom: toInt(draft.from), sizeTo: toInt(draft.to) } : {}) } }), `«${draft.label.trim()}» agregad${feminine(kind) ? 'a' : 'o'}. Ya puedes elegirl${feminine(kind) ? 'a' : 'o'} en el producto.`);
        if (ok) setDraft(emptyDraft);
    }

    async function saveEdit(option: VocabularyOption & Partial<SizeRange>) {
        if (!editing) return;
        const problem = localError(editing.draft);
        if (problem) { setError(problem); return; }
        const ok = await run(option.value, () => api.mutate(saveMutation, {
            input: { id: option.id ?? null, kind, value: option.value, label: editing.draft.label, ...(isRange ? { sizeFrom: toInt(editing.draft.from), sizeTo: toInt(editing.draft.to) } : {}) },
        }), 'Cambios guardados.');
        if (ok) setEditing(null);
    }

    const isCommon = (option: VocabularyOption) => isRange ? DEFAULT_SIZE_RANGES.some(range => range.value === option.value) : !option.id;
    const canEdit = (option: VocabularyOption) => isRange || !!option.id;

    return <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
        <DialogContent className="sm:max-w-xl" data-workshop-vocabulary={kind}>
            <DialogHeader>
                <DialogTitle>{TITLES[kind]} de tu taller</DialogTitle>
                <DialogDescription>
                    {isRange
                        ? `Ajusta desde y hasta de cada rango o crea rangos nuevos. Las tallas van de ${SIZE_LIMITS.min} a ${SIZE_LIMITS.max} y una talla pertenece a un solo rango.`
                        : `Los valores comunes son de todos los talleres. Los que agregues aquí solo los usa tu taller.`}
                </DialogDescription>
            </DialogHeader>
            {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <ul className="space-y-2" aria-busy={isLoading || undefined}>
                {options.map(option => {
                    const key = option.value;
                    const current = editing?.key === key ? editing.draft : null;
                    return <li key={key} className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm">
                        {current ? <>
                            {isRange && isCommon(option)
                                ? <span className="min-w-0 flex-1 font-medium">{option.label}</span>
                                : <input aria-label={`Nombre de ${option.label}`} className={`${inputClass} flex-1 basis-40`} maxLength={LABEL_MAX} value={current.label} onChange={event => setEditing({ key, draft: { ...current, label: event.target.value } })} />}
                            {isRange && <SizeInputs draft={current} onChange={next => setEditing({ key, draft: next })} name={option.label} />}
                            <Button type="button" size="sm" className="h-9" disabled={!!busy} onClick={() => void saveEdit(option)}>
                                {busy === key ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}Guardar
                            </Button>
                            <Button type="button" size="sm" variant="ghost" className="h-9" onClick={() => setEditing(null)}><X className="size-4" aria-hidden="true" /><span className="sr-only">Cancelar</span></Button>
                        </> : <>
                            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                <span className="font-medium">{isRange ? rangeLabel(option as SizeRange) : option.label}</span>
                                <span className="ml-2 text-xs text-muted-foreground">{isCommon(option) ? (option.id ? 'Común, ajustado por tu taller' : 'Común') : 'De tu taller'}</span>
                            </span>
                            {canEdit(option) && <Button type="button" size="sm" variant="ghost" className="h-8" disabled={!!busy}
                                onClick={() => { setError(''); setEditing({ key, draft: { label: option.label, from: String(option.from ?? ''), to: String(option.to ?? '') } }); }}>
                                <Pencil className="size-4" aria-hidden="true" /><span className="sr-only">Editar {option.label}</span>
                            </Button>}
                            {option.id && <Button type="button" size="sm" variant="ghost" className="h-8 text-destructive hover:text-destructive" disabled={!!busy}
                                onClick={() => void run(key, () => api.mutate(deleteMutation, { id: option.id }), isCommon(option) ? `${option.label} vuelve a su rango común.` : `«${option.label}» eliminad${feminine(kind) ? 'a' : 'o'}.`)}>
                                {busy === key ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
                                <span className="sr-only">{isCommon(option) ? `Restablecer ${option.label}` : `Eliminar ${option.label}`}</span>
                            </Button>}
                        </>}
                    </li>;
                })}
            </ul>
            <form onSubmit={event => void add(event)} className="space-y-2 rounded-md border border-dashed p-3">
                <p className="text-sm font-medium">{`${feminine(kind) ? 'Nueva' : 'Nuevo'} ${KIND_NOUN[kind]}`}</p>
                <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-0 flex-1 basis-40 text-sm">Nombre
                        <input className={`${inputClass} mt-1`} maxLength={LABEL_MAX} value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} placeholder={isRange ? 'Ej.: Juvenil' : kind === 'ESTILO' ? 'Ej.: Mocasines' : kind === 'SUELA' ? 'Ej.: Poliuretano' : 'Ej.: Gamuza'} />
                    </label>
                    {isRange && <SizeInputs draft={draft} onChange={setDraft} name="el rango nuevo" labelled />}
                    <Button type="submit" className="h-9" disabled={!!busy}>
                        {busy === 'new' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}Agregar
                    </Button>
                </div>
            </form>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose}>Cerrar</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;

}


function SizeInputs({ draft: value, onChange, name, labelled }: { draft: Draft; onChange: (next: Draft) => void; name: string; labelled?: boolean }) {
    const field = (key: 'from' | 'to', text: string) => {
        const input = <input type="number" inputMode="numeric" min={SIZE_LIMITS.min} max={SIZE_LIMITS.max} step={1} className={sizeClass}
            aria-label={labelled ? undefined : `Talla ${text.toLowerCase()} de ${name}`} value={value[key]} onChange={event => onChange({ ...value, [key]: event.target.value })} />;
        return labelled ? <label className="w-20 text-sm">{text}<span className="mt-1 block">{input}</span></label> : <span className="w-20">{input}</span>;
    };
    return <>{field('from', 'Desde')}{field('to', 'Hasta')}</>;
}
