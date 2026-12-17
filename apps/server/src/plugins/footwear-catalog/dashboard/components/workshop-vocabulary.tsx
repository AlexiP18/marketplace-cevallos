import { api, Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useQuery } from '@vendure/dashboard';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Pencil, Plus, RotateCcw, Settings2, Trash2, Undo2, X } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { showActionToast } from '../../../shared/dashboard/action-toast';
import { NumberStepper } from '../../../shared/dashboard/number-stepper';
import { hexFromColorCode } from '../../product-rules';
import {
    buildVocabulary, KIND_NOUN, LABEL_MAX, optionsOf, rangeLabel, removedCommonOptions, SIZE_LIMITS, sizeRangeError,
    type SizeRange, type VocabularyKind, type VocabularyOption, type WorkshopVocabularyValue,
} from '../../catalog-vocabulary';

const fieldsOf = 'id kind value label sizeFrom sizeTo hidden removed colorCode';
const valuesQuery = `query WorkshopCatalogValues { workshopCatalogValues { ${fieldsOf} } }`;
const saveMutation = `mutation SaveWorkshopCatalogValue($input: SaveWorkshopCatalogValueInput!) { saveWorkshopCatalogValue(input: $input) { ${fieldsOf} } }`;
const deleteMutation = `mutation DeleteWorkshopCatalogValue($id: ID!) { deleteWorkshopCatalogValue(id: $id) }`;
const hiddenMutation = `mutation SetWorkshopCatalogValueHidden($kind: WorkshopCatalogValueKind!, $value: String!, $hidden: Boolean!) { setWorkshopCatalogValueHidden(kind: $kind, value: $value, hidden: $hidden) { ${fieldsOf} } }`;
const removeCommonMutation = `mutation RemoveCommonWorkshopCatalogValue($kind: WorkshopCatalogValueKind!, $value: String!) { removeCommonWorkshopCatalogValue(kind: $kind, value: $value) { ${fieldsOf} } }`;
export const WORKSHOP_VOCABULARY_KEY = ['workshop-catalog-values'] as const;

/** ECOMM-186: estilos, suelas, capelladas y rangos de talla del taller activo (comunes más los propios). ECOMM-195: y su paleta de colores. */
export function useWorkshopVocabulary() {
    const query = useQuery({
        queryKey: WORKSHOP_VOCABULARY_KEY,
        queryFn: () => api.query(valuesQuery) as Promise<{ workshopCatalogValues: WorkshopVocabularyValue[] }>,
        staleTime: 60_000,
    });
    const rows = query.data?.workshopCatalogValues;
    const vocabulary = useMemo(() => buildVocabulary(rows ?? []), [rows]);
    return { vocabulary, rows: rows ?? [], isLoading: query.isLoading };
}

const TITLES: Record<VocabularyKind, string> = { ESTILO: 'Estilos', SUELA: 'Suelas', CAPELLADA: 'Capelladas', RANGO_TALLA: 'Rangos de talla', COLOR: 'Colores' };
const PLACEHOLDER: Record<VocabularyKind, string> = { ESTILO: 'Ej.: Mocasines', SUELA: 'Ej.: Poliuretano', CAPELLADA: 'Ej.: Gamuza', RANGO_TALLA: 'Ej.: Juvenil', COLOR: 'Ej.: Vino' };
/** Concordancia de género: «la suela agregada», «el estilo agregado». */
const feminine = (kind: VocabularyKind) => kind === 'SUELA' || kind === 'CAPELLADA';
const inputClass = 'h-9 w-full min-w-0 rounded-md border bg-background px-3 text-sm';

type Draft = { label: string; from: string; to: string; code: string };
const emptyDraft: Draft = { label: '', from: '', to: '', code: '' };
const toInt = (value: string) => value.trim() === '' ? NaN : Number(value);
type Option = VocabularyOption & Partial<SizeRange>;

/**
 * Botón «Administrar» y diálogo de los valores del taller. ECOMM-187: además de agregar, renombrar y quitar los propios,
 * el taller elige qué valores aparecen en las listas de la ficha (los comunes también) y puede eliminar los comunes
 * solo para su taller. Un valor en uso en algún producto o en sus variantes no se elimina. Ningún otro taller ve estos
 * cambios.
 */
export function WorkshopVocabularyManager({ kind, disabled, label = 'Administrar' }: { kind: VocabularyKind; disabled?: boolean; label?: string }) {
    const [open, setOpen] = useState(false);
    return <>
        <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2" disabled={disabled} onClick={() => setOpen(true)}>
            <Settings2 className="size-4" aria-hidden="true" />{label}{label === 'Administrar' && <span className="sr-only"> {TITLES[kind].toLowerCase()}</span>}
        </Button>
        {open && <VocabularyDialog kind={kind} onClose={() => setOpen(false)} />}
    </>;
}

function VocabularyDialog({ kind, onClose }: { kind: VocabularyKind; onClose: () => void }) {
    const { vocabulary, rows, isLoading } = useWorkshopVocabulary();
    const client = useQueryClient();
    const [draft, setDraft] = useState<Draft>(emptyDraft);
    const [editing, setEditing] = useState<{ key: string; draft: Draft } | null>(null);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const isRange = kind === 'RANGO_TALLA';
    const isColor = kind === 'COLOR';
    const options = optionsOf(vocabulary, kind) as Option[];
    const removed = removedCommonOptions(rows, kind);
    const visibleCount = options.filter(option => !option.hidden).length;
    const noun = KIND_NOUN[kind];
    const art = feminine(kind) ? 'la' : 'el';
    const ending = feminine(kind) ? 'a' : 'o';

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

    const localError = (value: Draft) => !value.label.trim() ? 'Escribe un nombre.'
        : isRange ? sizeRangeError(toInt(value.from), toInt(value.to))
        : isColor && !hexFromColorCode(value.code) ? 'Indica el tono en HEX (#RRGGBB), RGB o CMYK, o elígelo en la muestra.' : undefined;
    const extra = (value: Draft) => isRange ? { sizeFrom: toInt(value.from), sizeTo: toInt(value.to) } : isColor ? { colorCode: value.code } : {};

    async function add(event: FormEvent) {
        event.preventDefault();
        // El diálogo va en un portal, pero React propaga el envío al formulario del producto: se detiene aquí.
        event.stopPropagation();
        const problem = localError(draft);
        if (problem) { setError(problem); return; }
        const ok = await run('new', () => api.mutate(saveMutation, { input: { kind, label: draft.label, ...extra(draft) } }), `«${draft.label.trim()}» agregad${ending}. Ya puedes elegirl${ending} en el producto.`);
        if (ok) setDraft(emptyDraft);
    }

    async function saveEdit(option: Option) {
        if (!editing) return;
        const problem = localError(editing.draft);
        if (problem) { setError(problem); return; }
        const ok = await run(option.value, () => api.mutate(saveMutation, {
            input: { id: option.id ?? null, kind, value: option.value, label: editing.draft.label, ...extra(editing.draft) },
        }), 'Cambios guardados.');
        if (ok) setEditing(null);
    }

    const toggleHidden = (option: Option, show: boolean) => run(`show-${option.value}`, () => api.mutate(hiddenMutation, { kind, value: option.value, hidden: !show }),
        show ? `«${option.label}» vuelve a aparecer en la lista.` : `«${option.label}» ya no aparece en la lista. Los productos que l${ending} tienen no cambian.`);
    const remove = (option: Option) => run(option.value, () => option.common
        ? api.mutate(removeCommonMutation, { kind, value: option.value })
        : api.mutate(deleteMutation, { id: option.id }), `«${option.label}» eliminad${ending}.`);
    const reset = (option: Option) => run(`reset-${option.value}`, () => api.mutate(deleteMutation, { id: option.id }), `${option.label} vuelve a su rango común.`);
    const restore = (option: VocabularyOption) => run(`restore-${option.value}`, () => api.mutate(deleteMutation, { id: option.id }), `«${option.label}» restaurad${ending}.`);

    return <Dialog open onOpenChange={next => { if (!next) onClose(); }}>
        <DialogContent className="dialog-fixed-frame sm:max-w-2xl" data-workshop-vocabulary={kind}>
            <DialogHeader>
                <DialogTitle>{TITLES[kind]} de tu taller</DialogTitle>
                <DialogDescription>
                    Marca los que quieres ver en la lista de la ficha. Los comunes son de todos los talleres: si los eliminas, solo
                    desaparecen para tu taller. No se puede eliminar {art} {noun} que usa un producto o sus variantes.
                    {isRange ? ` Las tallas van de ${SIZE_LIMITS.min} a ${SIZE_LIMITS.max} y una talla pertenece a un solo rango.` : ''}
                    {isColor ? ' Las combinaciones de color del producto se eligen de esta paleta. Un color en uso puede cambiar de tono, no de nombre.' : ''}
                </DialogDescription>
            </DialogHeader>
            {/* ECOMM-195: el título y «Cerrar» quedan fijos; solo este cuerpo se desplaza (dialog-frame.css). */}
            <div className="space-y-4">
            {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>En la lista: {visibleCount} de {options.length}</span>
                <span aria-hidden="true">Mostrar</span>
            </div>
            <ul className="space-y-2" aria-busy={isLoading || undefined} aria-label={`${TITLES[kind]} de tu taller`}>
                {options.map(option => {
                    const key = option.value;
                    const current = editing?.key === key ? editing.draft : null;
                    const name = isRange && option.from != null ? rangeLabel(option as SizeRange) : option.label;
                    return <li key={key} className={`flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm ${option.hidden ? 'bg-muted/40' : ''}`}>
                        {current ? <>
                            {isRange && option.common
                                ? <span className="min-w-0 flex-1 font-medium">{option.label}</span>
                                : <input aria-label={`Nombre de ${option.label}`} className={`${inputClass} flex-1 basis-40`} maxLength={LABEL_MAX} value={current.label} onChange={event => setEditing({ key, draft: { ...current, label: event.target.value } })} />}
                            {isRange && <SizeInputs draft={current} onChange={next => setEditing({ key, draft: next })} name={option.label} />}
                            {isColor && <ColorCodeInputs draft={current} onChange={next => setEditing({ key, draft: next })} name={option.label} />}
                            <Button type="button" size="sm" className="h-9" disabled={!!busy} onClick={() => void saveEdit(option)}>
                                {busy === key ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}Guardar
                            </Button>
                            <Button type="button" size="sm" variant="ghost" className="h-9" onClick={() => setEditing(null)}><X className="size-4" aria-hidden="true" /><span className="sr-only">Cancelar</span></Button>
                        </> : <>
                            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                {isColor && <ColorSwatch code={option.code} />}
                                <span className={`font-medium ${option.hidden ? 'text-muted-foreground' : ''}`}>{name}</span>
                                {isColor && option.code && <span className="ml-2 font-mono text-xs text-muted-foreground">{option.code}</span>}
                                <span className="ml-2 text-xs text-muted-foreground">
                                    {option.common ? (option.adjusted ? 'Común, ajustado por tu taller' : 'Común') : 'De tu taller'}{option.hidden ? ' · oculto' : ''}
                                </span>
                            </span>
                            {(isRange || !option.common) && <Button type="button" size="sm" variant="ghost" className="size-8 p-0" disabled={!!busy}
                                onClick={() => { setError(''); setEditing({ key, draft: { label: option.label, from: String(option.from ?? ''), to: String(option.to ?? ''), code: option.code ?? '' } }); }}>
                                <Pencil className="size-4" aria-hidden="true" /><span className="sr-only">Editar {option.label}</span>
                            </Button>}
                            {isRange && option.common && option.adjusted && <Button type="button" size="sm" variant="ghost" className="size-8 p-0" disabled={!!busy} onClick={() => void reset(option)}>
                                {busy === `reset-${key}` ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="size-4" aria-hidden="true" />}
                                <span className="sr-only">Restablecer {option.label} a su rango común</span>
                            </Button>}
                            <Button type="button" size="sm" variant="ghost" className="size-8 p-0 text-destructive hover:text-destructive" disabled={!!busy} onClick={() => void remove(option)}>
                                {busy === key ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
                                <span className="sr-only">Eliminar {option.label}</span>
                            </Button>
                            {/* Un <div>, no un <label>: el label volvería a pulsar la casilla y la dejaría como estaba. */}
                            <div className="flex size-8 items-center justify-center" title={option.hidden ? 'Mostrar en la lista' : 'Ocultar de la lista'}>
                                {busy === `show-${key}`
                                    ? <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                    : <Checkbox checked={!option.hidden} disabled={!!busy} onCheckedChange={state => void toggleHidden(option, !!state)} aria-label={`Mostrar ${option.label} en la lista`} />}
                            </div>
                        </>}
                    </li>;
                })}
            </ul>
            {removed.length > 0 && <section className="space-y-2" aria-labelledby={`removed-${kind}`}>
                <h3 id={`removed-${kind}`} className="text-sm font-medium">Comunes eliminados</h3>
                <ul className="flex flex-wrap gap-2">
                    {removed.map(option => <li key={option.value}>
                        <Button type="button" variant="outline" size="sm" className="h-8" disabled={!!busy} onClick={() => void restore(option)}>
                            {busy === `restore-${option.value}` ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Undo2 className="size-4" aria-hidden="true" />}
                            Restaurar {option.label}
                        </Button>
                    </li>)}
                </ul>
            </section>}
            <form onSubmit={event => void add(event)} className="space-y-2 rounded-md border border-dashed p-3">
                <p className="text-sm font-medium">{`${feminine(kind) ? 'Nueva' : 'Nuevo'} ${noun}`}</p>
                <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-0 flex-1 basis-40 text-sm">Nombre
                        <input className={`${inputClass} mt-1`} maxLength={LABEL_MAX} value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} placeholder={PLACEHOLDER[kind]} />
                    </label>
                    {isRange && <SizeInputs draft={draft} onChange={setDraft} name="el rango nuevo" labelled />}
                    {isColor && <ColorCodeInputs draft={draft} onChange={setDraft} name="el color nuevo" labelled />}
                    <Button type="submit" className="h-9" disabled={!!busy}>
                        {busy === 'new' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}Agregar
                    </Button>
                </div>
            </form>
            </div>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose}>Cerrar</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}

/** Desde y hasta de un rango, con el contador de tallas (ECOMM-187). */
function SizeInputs({ draft: value, onChange, name, labelled }: { draft: Draft; onChange: (next: Draft) => void; name: string; labelled?: boolean }) {
    const field = (key: 'from' | 'to', text: string) => {
        const id = `size-${key}-${name.replace(/\W+/g, '-')}`;
        const input = <NumberStepper id={id} value={value[key]} step={1} min={SIZE_LIMITS.min} max={SIZE_LIMITS.max}
            ariaLabel={labelled ? undefined : `Talla ${text.toLowerCase()} de ${name}`} onChange={next => onChange({ ...value, [key]: next })} />;
        return labelled
            ? <div className="w-32 text-sm"><label htmlFor={id}>{text}</label><div className="mt-1">{input}</div></div>
            : <div className="w-32">{input}</div>;
    };
    return <>{field('from', 'Desde')}{field('to', 'Hasta')}</>;
}

/** ECOMM-195: muestra del tono de un color; el nombre siempre va al lado (el color no es la única pista). */
export function ColorSwatch({ code }: { code?: string | null }) {
    return <span className="mr-2 inline-block size-4 shrink-0 rounded-full border border-foreground/30 align-[-0.2em]" style={{ background: code ?? 'transparent' }} aria-hidden="true" />;
}

/** ECOMM-195: tono de un color de la paleta: texto (HEX, RGB o CMYK) y selector nativo. */
function ColorCodeInputs({ draft: value, onChange, name, labelled }: { draft: Draft; onChange: (next: Draft) => void; name: string; labelled?: boolean }) {
    const id = `color-code-${name.replace(/\W+/g, '-')}`;
    const hex = hexFromColorCode(value.code);
    const text = <input id={id} className={`${inputClass} font-mono`} value={value.code} placeholder="#8b1e3f" aria-invalid={value.code && !hex ? true : undefined}
        aria-label={labelled ? undefined : `Tono de ${name}`} onChange={event => onChange({ ...value, code: event.target.value })} />;
    const picker = <input type="color" value={hex ?? '#000000'} onChange={event => onChange({ ...value, code: event.target.value })}
        className="h-9 w-12 shrink-0 cursor-pointer rounded border bg-background" aria-label={`Elegir el tono de ${name}`} />;
    return labelled
        ? <div className="w-44 text-sm"><label htmlFor={id}>Tono</label><div className="mt-1 flex gap-2">{text}{picker}</div></div>
        : <div className="flex w-44 gap-2">{text}{picker}</div>;
}
