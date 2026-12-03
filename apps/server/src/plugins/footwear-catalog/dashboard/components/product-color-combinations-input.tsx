import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@vendure/dashboard';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { hexFromColorCode, presetColors, repeatedCombinationMessage, repeatedCombinations } from '../../product-rules';
import { MissingHint, RequiredMark, useMissingProductData } from './product-required';

export type ProductColorCombination = {
    primarioNombre: string;
    primarioCodigo: string;
    secundarioNombre: string;
    secundarioCodigo: string;
    terciarioNombre: string;
    terciarioCodigo: string;
};

export { presetColors } from '../../product-rules';

const slots = ['primario', 'secundario', 'terciario'] as const;
const emptyCombination = (): ProductColorCombination => ({
    primarioNombre: '', primarioCodigo: '', secundarioNombre: '', secundarioCodigo: '', terciarioNombre: '', terciarioCodigo: '',
});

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
 * primario y su código son obligatorios; secundario y terciario, opcionales. Las variantes se arman con estas
 * combinaciones al guardar el producto.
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
    const add = () => { onChange([...combinations, emptyCombination()]); setActive(String(combinations.length)); };
    const remove = (index: number) => { onChange(combinations.filter((_, item) => item !== index)); setActive(String(Math.max(0, index - 1))); };
    // ECOMM-187: una combinación no puede repetir a otra, ni por los nombres ni por los códigos de color.
    const repeated = repeatedCombinations(combinations);
    const repeatOf = (index: number) => repeated.find(item => item.index === index);
    const { missing } = useMissingProductData();

    return <div className="space-y-4" data-product-color-combinations>
        <p className="text-sm text-muted-foreground">Cada pestaña es una combinación que vendes; necesitas al menos una<RequiredMark />. El color primario y su código son obligatorios; los demás, opcionales. No repitas una combinación con otros nombres o con los mismos códigos.</p>
        <MissingHint show={missing.has('colores')}>Agrega al menos una combinación con su color primario y su código.</MissingHint>
        <datalist id="product-preset-colors">{Object.keys(presetColors).map(color => <option key={color} value={color} />)}</datalist>
        {combinations.length === 0
            ? <div className="flex flex-col items-start gap-3 rounded-md border border-dashed p-4">
                <p className="text-sm">Aún no hay colores. Agrega la primera combinación para poder crear variantes.</p>
                <Button type="button" variant="outline" onClick={add}><Plus className="size-4" aria-hidden="true" />Agregar color</Button>
            </div>
            : <Tabs value={String(current)} onValueChange={next => setActive(String(next))}>
                <div className="flex flex-wrap items-center gap-2">
                    <TabsList className="h-auto max-w-full flex-wrap justify-start">
                        {combinations.map((combination, index) => {
                            const hex = colorAsHex(combination.primarioCodigo ?? '');
                            return <TabsTrigger key={index} value={String(index)} className="gap-2">
                                <span className="size-3 shrink-0 rounded-full border" style={{ background: hex ?? 'transparent' }} aria-hidden="true" />
                                Color {index + 1}
                                {!combination.primarioNombre?.trim() || !hex ? <span className="text-destructive" title="Falta el color primario o su código">*</span> : null}
                                {repeatOf(index) ? <span className="text-xs font-medium text-destructive" title={repeatedCombinationMessage(repeatOf(index)!)}>Repetido</span> : null}
                            </TabsTrigger>;
                        })}
                    </TabsList>
                    <Button type="button" variant="outline" size="sm" className="h-9" onClick={add}><Plus className="size-4" aria-hidden="true" />Agregar color</Button>
                </div>
                {combinations.map((combination, index) => <TabsContent key={index} value={String(index)} className="mt-4">
                    <fieldset className="space-y-3">
                        <legend className="sr-only">Color {index + 1}</legend>
                        {repeatOf(index) && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{repeatedCombinationMessage(repeatOf(index)!)}</p>}
                        {slots.map(slot => {
                            const nameKey = `${slot}Nombre` as keyof ProductColorCombination;
                            const codeKey = `${slot}Codigo` as keyof ProductColorCombination;
                            const code = combination[codeKey] ?? '';
                            const hex = colorAsHex(code);
                            const required = slot === 'primario';
                            return <div key={slot} className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                                <label className="text-sm">{slotLabel[slot]}{required ? ' *' : ''}
                                    <input list="product-preset-colors" value={combination[nameKey] ?? ''} aria-required={required || undefined} onChange={event => {
                                        const color = event.target.value;
                                        const oldPreset = presetColors[combination[nameKey]];
                                        update(index, { [nameKey]: color, ...(oldPreset === code || !code ? { [codeKey]: presetColors[color] ?? '' } : {}) });
                                    }} className={inputClass} />
                                </label>
                                <label className="text-sm">Código{required ? ' *' : ''}
                                    <input value={code} aria-required={required || undefined} aria-invalid={code && !hex ? true : undefined} onChange={event => update(index, { [codeKey]: event.target.value })} placeholder="#112233, rgb(…), cmyk(…)" className={inputClass} />
                                </label>
                                <label className="text-sm">Muestra
                                    <input type="color" value={hex ?? '#000000'} onChange={event => update(index, { [codeKey]: event.target.value })} className="mt-1 block h-9 w-12 cursor-pointer rounded border bg-background" aria-label={`Elegir ${slotLabel[slot].toLowerCase()} del color ${index + 1}`} />
                                </label>
                                {code && !hex && <p className="text-sm text-destructive sm:col-span-3">Usa HEX (#RRGGBB), RGB, CMYK o un color predefinido.</p>}
                            </div>;
                        })}
                        <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => remove(index)}>
                            <Trash2 className="size-4" aria-hidden="true" />Quitar color {index + 1}
                        </Button>
                    </fieldset>
                </TabsContent>)}
            </Tabs>}
    </div>;
}
