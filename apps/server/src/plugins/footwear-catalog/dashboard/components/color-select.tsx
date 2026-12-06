import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from '@vendure/dashboard';
import { useMemo } from 'react';
import { type VocabularyOption, visibleOptions } from '../../catalog-vocabulary';
import { ColorSwatch } from './workshop-vocabulary';

export type PaletteColor = VocabularyOption & { legacy?: boolean };

/**
 * ECOMM-195: opciones de un selector de color: los colores visibles de la paleta del taller, más el color que la
 * combinación ya tiene si no está en la paleta (oculto, eliminado o escrito antes de que existiera la paleta), para que
 * no se pierda al guardar.
 */
export function paletteOptions(colors: readonly VocabularyOption[], name: string, code: string): PaletteColor[] {
    const options: PaletteColor[] = visibleOptions(colors, 'COLOR', name || null);
    const current = name.trim();
    if (current && !options.some(option => option.value.toLowerCase() === current.toLowerCase())) {
        options.push({ value: current, label: current, code: code || undefined, legacy: true });
    }
    return options;
}

/**
 * ECOMM-195: selector de color con búsqueda. Al elegir un color se copian su nombre y su tono (HEX) de la paleta;
 * los opcionales se pueden vaciar.
 */
export function ColorSelect({ id, colors, name, code, mandatory, invalid, label, onChange }: {
    id: string;
    colors: readonly VocabularyOption[];
    name: string;
    code: string;
    /** Obligatorio (aria-required); sin `required` nativo, que bloquearía el envío desde una pestaña oculta. */
    mandatory?: boolean;
    invalid?: boolean;
    label: string;
    onChange: (color: { name: string; code: string }) => void;
}) {
    const options = useMemo(() => paletteOptions(colors, name, code), [colors, name, code]);
    const selected = options.find(option => option.value.toLowerCase() === name.trim().toLowerCase()) ?? null;
    return <Combobox<PaletteColor>
        items={options}
        value={selected}
        onValueChange={(option: PaletteColor | null) => onChange(option ? { name: option.value, code: option.code ?? '' } : { name: '', code: '' })}
        itemToStringLabel={(option: PaletteColor) => option.label}
        isItemEqualToValue={(option: PaletteColor, value: PaletteColor) => option.value === value.value}
        autoHighlight
    >
        <ComboboxInput id={id} className="mt-1 h-9 w-full" placeholder="Buscar color…" showClear={!mandatory && Boolean(selected)}
            aria-required={mandatory || undefined} aria-invalid={invalid || undefined} aria-label={label} />
        <ComboboxContent>
            <ComboboxEmpty>Ningún color coincide. Agrégalo con «Administrar colores».</ComboboxEmpty>
            <ComboboxList>
                {(option: PaletteColor) => <ComboboxItem key={option.value} value={option}>
                    <ColorSwatch code={option.code} />
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {option.legacy && <span className="text-xs text-muted-foreground">fuera de la paleta</span>}
                </ComboboxItem>}
            </ComboboxList>
        </ComboboxContent>
    </Combobox>;
}
