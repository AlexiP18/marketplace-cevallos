import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@vendure/dashboard';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { showActionToast } from '../../../shared/dashboard/action-toast';
import { COMBINATION_NAME_MAX, hexFromColorCode, MAX_COLOR_COMBINATIONS, repeatedCombinationMessage, repeatedCombinations } from '../../product-rules';
import { ColorSelect } from './color-select';
import { MissingHint, RequiredMark, useMissingProductData } from './product-required';
import { ColorSwatch, useWorkshopVocabulary, WorkshopVocabularyManager } from './workshop-vocabulary';

export type ProductColorCombination = {
    primarioNombre: string;
    primarioCodigo: string;
    secundarioNombre: string;
    secundarioCodigo: string;
    terciarioNombre: string;
    terciarioCodigo: string;
    /** ECOMM-195: nombre opcional de la combinación. */
    nombre?: string | null;
    /** ECOMM-203: rangos de talla de la ficha en que se fabrica la combinación; vacío o ausente: todos. */
    rangosTalla?: string[] | null;
};

export { presetColors } from '../../product-rules';

const slots = ['primario', 'secundario', 'terciario'] as const;
const emptyCombination = (): ProductColorCombination => ({
    primarioNombre: '', primarioCodigo: '', secundarioNombre: '', secundarioCodigo: '', terciarioNombre: '', terciarioCodigo: '', nombre: '', rangosTalla: [],
});

/** ECOMM-203: copia el tono (HEX) de un color al portapapeles; el ícono cambia un momento para confirmar. */
function CopyToneButton({ tone, label }: { tone: string; label: string }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(tone);
            setCopied(true);
            showActionToast(`Tono ${tone} copiado.`, 'success');
            window.setTimeout(() => setCopied(false), 1500);
        } catch {
            showActionToast('No se pudo copiar el tono. Selecciónalo y cópialo con Ctrl+C.', 'error');
        }
    };
    return <Button type="button" variant="outline" size="icon" className="size-9 shrink-0" onClick={() => void copy()}
        aria-label={`Copiar el tono ${tone} del ${label.toLowerCase()}`} title="Copiar tono">
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
    </Button>;
}

/**
 * ECOMM-203: rangos de talla de la ficha en que se fabrica una combinación. Sin marcar ninguno, la combinación usa
 * todos; «Gestionar variantes» solo arma las tallas de los rangos marcados.
 */
function CombinationRanges({ index, title, selected, available, onChange }: {
    index: number;
    title: string;
    selected: string[];
    available: Array<{ value: string; label: string }>;
    onChange: (ranges: string[]) => void;
}) {
    const chosen = selected.filter(value => available.some(range => range.value === value));
    const toggle = (value: string, on: boolean) => onChange(on ? available.map(range => range.value).filter(item => item === value || chosen.includes(item)) : chosen.filter(item => item !== value));
    return <fieldset className="space-y-2" data-combination-ranges>
        <legend className="text-sm">Rangos de talla de {title}</legend>
        {available.length
            ? <div className="flex flex-wrap gap-2">
                {available.map(range => <label key={range.value} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                    <input type="checkbox" className="size-4" checked={chosen.includes(range.value)} onChange={event => toggle(range.value, event.target.checked)}
                        id={`color-${index}-range-${range.value}`} />
                    {range.label}
                </label>)}
            </div>
            : <p className="text-sm text-muted-foreground">Elige primero los rangos de talla del producto en «Precios», pestaña «Rangos de talla».</p>}
        {available.length > 0 && <p className="text-xs text-muted-foreground">{chosen.length ? `Esta combinación se fabrica en ${chosen.length === 1 ? '1 rango' : `${chosen.length} rangos`}.` : 'Sin marcar: se fabrica en todos los rangos del producto.'}</p>}
    </fieldset>;
}

/** HEX de un código de color; además de lo que reconoce el servidor, acepta los nombres de color CSS del navegador. */
export function colorAsHex(input: string): string | undefined {
    const known = hexFromColorCode(input);
    if (known) return known;
    const value = input.trim();
    if (value && typeof document !== 'undefined' && typeof CSS !== 'undefined' && CSS.supports('color', value)) {
        const context = document.createElement('canvas').getContext('2d');
        if (context) {
            context.fillStyle = value;
            if (/^#[\da-f]{6}$/i.test(context.fillStyle)) return context.fillStyle;
        }
    }
}

const COMBINATIONS_PATH = 'customFields.combinacionesColores';
const slotLabel: Record<typeof slots[number], string> = { primario: 'Color primario', secundario: 'Color secundario', terciario: 'Color terciario' };
const inputClass = 'mt-1 h-9 w-full min-w-0 rounded-md border bg-background px-3';

/**
 * ECOMM-185: combinaciones de color en un bloque propio, una pestaña por combinación («Color 1», «Color 2», …). El
 * primario es obligatorio; secundario y terciario, opcionales. Las variantes se arman con estas combinaciones al
 * guardar el producto. ECOMM-195: cada color se elige de la paleta del taller («Administrar colores»), que trae su
 * tono; la combinación puede tener un nombre propio, y un producto admite hasta 20.
 */
export function ProductColorCombinationsBlock() {
    const form = useFormContext();
    const value = form.watch(COMBINATIONS_PATH);
    const combinations: ProductColorCombination[] = Array.isArray(value) ? value : [];
    const [active, setActive] = useState('0');
    const current = Math.min(Number(active), Math.max(combinations.length - 1, 0));
    const onChange = (next: ProductColorCombination[]) => form.setValue(COMBINATIONS_PATH, next, { shouldDirty: true, shouldValidate: true });
    const update = (index: number, patch: Partial<ProductColorCombination>) =>
        onChange(combinations.map((combination, item) => item === index ? { ...combination, ...patch } : combination));
    const full = combinations.length >= MAX_COLOR_COMBINATIONS;
    const add = () => { if (full) return; onChange([...combinations, emptyCombination()]); setActive(String(combinations.length)); };
    const remove = (index: number) => { onChange(combinations.filter((_, item) => item !== index)); setActive(String(Math.max(0, index - 1))); };
    // ECOMM-187: una combinación no puede repetir a otra, ni por los nombres ni por los códigos de color.
    const repeated = repeatedCombinations(combinations);
    const repeatOf = (index: number) => repeated.find(item => item.index === index);
    const { missing } = useMissingProductData();
    const { vocabulary } = useWorkshopVocabulary();
    const productRanges: string[] = form.watch('customFields.rangoTallas') ?? [];
    const availableRanges = productRanges.map(value => ({ value, label: vocabulary.ranges.find(range => range.value === value)?.label ?? value }));
    const addButton = <Button type="button" variant="outline" size="sm" className="h-9" onClick={add} disabled={full} data-tour="add-combination">
        <Plus className="size-4" aria-hidden="true" />Agregar color
    </Button>;

    return <div className="space-y-4" data-product-color-combinations>
        <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="min-w-0 flex-1 basis-72 text-sm text-muted-foreground">Cada pestaña es una combinación que vendes; necesitas al menos una<RequiredMark />. Elige los colores de tu paleta: el primario es obligatorio y los demás, opcionales. No repitas una combinación.</p>
            <div data-tour="color-palette"><WorkshopVocabularyManager kind="COLOR" label="Administrar colores" /></div>
        </div>
        <MissingHint show={missing.has('colores')}>Agrega al menos una combinación con su color primario.</MissingHint>
        {combinations.length === 0
            ? <div className="flex flex-col items-start gap-3 rounded-md border border-dashed p-4">
                <p className="text-sm">Aún no hay colores. Agrega la primera combinación para poder crear variantes.</p>
                {addButton}
            </div>
            : <Tabs value={String(current)} onValueChange={next => setActive(String(next))}>
                {/* ECOMM-195: el botón va en su propia fila; las pestañas pueden ocupar varias líneas sin taparlo. */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                        {combinations.length} de {MAX_COLOR_COMBINATIONS} combinaciones{full ? '. Llegaste al máximo.' : ''}
                    </p>
                    {addButton}
                </div>
                <TabsList className="h-auto w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto">
                    {combinations.map((combination, index) => {
                        const hex = colorAsHex(combination.primarioCodigo ?? '');
                        const title = combination.nombre?.trim();
                        return <TabsTrigger key={index} value={String(index)} className="h-8 max-w-full flex-none gap-2">
                            <span className="size-3 shrink-0 rounded-full border" style={{ background: hex ?? 'transparent' }} aria-hidden="true" />
                            <span className="truncate">{title || <>Color {index + 1}</>}</span>
                            {!combination.primarioNombre?.trim() || !hex ? <span className="text-destructive" title="Falta el color primario">*</span> : null}
                            {repeatOf(index) ? <span className="text-xs font-medium text-destructive" title={repeatedCombinationMessage(repeatOf(index)!)}>Repetido</span> : null}
                        </TabsTrigger>;
                    })}
                </TabsList>
                {combinations.map((combination, index) => <TabsContent key={index} value={String(index)} className="mt-4">
                    <fieldset className="space-y-3">
                        <legend className="sr-only">{combination.nombre?.trim() || <>Color {index + 1}</>}</legend>
                        {repeatOf(index) && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{repeatedCombinationMessage(repeatOf(index)!)}</p>}
                        <label className="block text-sm">Nombre de la combinación (opcional)
                            <input value={combination.nombre ?? ''} maxLength={COMBINATION_NAME_MAX} placeholder={`Color ${index + 1}`}
                                onChange={event => update(index, { nombre: event.target.value })} className={`${inputClass} sm:max-w-sm`} />
                            <span className="mt-1 block text-xs text-muted-foreground">Sin nombre, la pestaña se llama «Color {index + 1}».</span>
                        </label>
                        {slots.map(slot => {
                            const nameKey = `${slot}Nombre` as const;
                            const codeKey = `${slot}Codigo` as const;
                            const name = combination[nameKey] ?? '';
                            const code = combination[codeKey] ?? '';
                            const hex = colorAsHex(code);
                            const required = slot === 'primario';
                            const id = `color-${index}-${slot}`;
                            return <div key={slot} className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)]">
                                <div className="text-sm" data-tour={required ? 'combination-primary' : undefined}>
                                    <label htmlFor={id}>{slotLabel[slot]}{required ? ' *' : ''}</label>
                                    <ColorSelect id={id} colors={vocabulary.colores} name={name} code={code} mandatory={required}
                                        invalid={required && missing.has('colores') && !name.trim()} label={`${slotLabel[slot]} de ${combination.nombre?.trim() || `Color ${index + 1}`}`}
                                        onChange={color => update(index, { [nameKey]: color.name, [codeKey]: color.code })} />
                                </div>
                                <div className="text-sm">
                                    <span>Tono</span>
                                    <div className="mt-1 flex items-center gap-2">
                                        <p className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-dashed px-3 font-mono text-xs text-muted-foreground">
                                            {name.trim() ? <><ColorSwatch code={hex} />{hex ?? (code || 'Sin tono')}</> : 'Elige un color'}
                                        </p>
                                        {hex && <CopyToneButton tone={hex} label={slotLabel[slot]} />}
                                    </div>
                                </div>
                                {name.trim() && !hex && <p className="text-sm text-destructive sm:col-span-2">Este color no tiene un tono válido. Corrígelo en «Administrar colores» o elige otro.</p>}
                            </div>;
                        })}
                        <CombinationRanges index={index} title={combination.nombre?.trim() || `Color ${index + 1}`} selected={combination.rangosTalla ?? []}
                            available={availableRanges} onChange={ranges => update(index, { rangosTalla: ranges })} />
                        <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => remove(index)}>
                            <Trash2 className="size-4" aria-hidden="true" />Quitar {combination.nombre?.trim() || <>color {index + 1}</>}
                        </Button>
                    </fieldset>
                </TabsContent>)}
            </Tabs>}
    </div>;
}
