import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@vendure/dashboard';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';

export type ProductColorCombination = {
    primarioNombre: string;
    primarioCodigo: string;
    secundarioNombre: string;
    secundarioCodigo: string;
    terciarioNombre: string;
    terciarioCodigo: string;
};

export const presetColors: Record<string, string> = {
    Negro: '#000000', Blanco: '#ffffff', Café: '#6f4e37', Beige: '#f5f5dc',
    Azul: '#0000ff', Rojo: '#ff0000', Rosa: '#ffc0cb', Miel: '#d99a26',
    Gris: '#808080', Verde: '#008000', Amarillo: '#ffff00', Morado: '#800080',
};

const slots = ['primario', 'secundario', 'terciario'] as const;
const emptyCombination = (): ProductColorCombination => ({
    primarioNombre: '', primarioCodigo: '', secundarioNombre: '', secundarioCodigo: '', terciarioNombre: '', terciarioCodigo: '',
});

export function colorAsHex(input: string): string | undefined {
    const value = input.trim();
    if (/^#[\da-f]{6}$/i.test(value)) return value;
    if (/^#[\da-f]{3}$/i.test(value)) return `#${[...value.slice(1)].map(c => c + c).join('')}`;
    const rgb = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+)?\s*\)$/i.exec(value);
    if (rgb) {
        const channels = rgb.slice(1, 4).map(Number);
        if (channels.some(channel => channel > 255)) return;
        return `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
    }
    const cmyk = /^cmyk\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*\)$/i.exec(value);
    if (cmyk) {
        const channels = cmyk.slice(1).map(channel => Number.parseFloat(channel) / (channel.endsWith('%') ? 100 : 1));
        if (channels.some(channel => !Number.isFinite(channel) || channel < 0 || channel > 1)) return;
        return `#${channels.slice(0, 3).map(channel => Math.round(255 * (1 - channel) * (1 - channels[3])).toString(16).padStart(2, '0')).join('')}`;
    }
    const preset = presetColors[Object.keys(presetColors).find(name => name.toLowerCase() === value.toLowerCase()) ?? ''];
    if (preset) return preset;
    if (typeof document !== 'undefined' && typeof CSS !== 'undefined' && CSS.supports('color', value)) {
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

    return <div className="space-y-4" data-product-color-combinations>
        <p className="text-sm text-muted-foreground">Cada pestaña es una combinación que vendes. El color primario y su código son obligatorios; los demás, opcionales.</p>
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
                            </TabsTrigger>;
                        })}
                    </TabsList>
                    <Button type="button" variant="outline" size="sm" className="h-9" onClick={add}><Plus className="size-4" aria-hidden="true" />Agregar color</Button>
                </div>
                {combinations.map((combination, index) => <TabsContent key={index} value={String(index)} className="mt-4">
                    <fieldset className="space-y-3">
                        <legend className="sr-only">Color {index + 1}</legend>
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
