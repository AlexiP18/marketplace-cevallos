'use client';

import {useId, type ReactNode} from 'react';
import {Check, Footprints, Layers, Palette, Ruler, Shapes, type LucideIcon} from 'lucide-react';
import {usePathname, useRouter} from '@/platform/i18n/navigation';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {swatchBackground, swatchColors} from '@/features/products/option-visuals';
import {
    capitalize, CLEARED_PARAMS, colorOptions, filterOptions, FOOTWEAR_FILTER_KEYS, materialLabelKey, styleLabelKey, styleOptions, toggleSize,
    type FootwearColor, type FootwearFilterValues,
} from './footwear-filter-options';

/**
 * «Características del calzado» en compra al detal (ECOMM-80): talla, color, estilo, capellada y suela, con los valores
 * del calzado que se está viendo. Las tallas se eligen en bloques, varias a la vez (ECOMM-81); los colores, con su
 * círculo, y el estilo, en píldoras como los colores (ECOMM-90).
 */
export function FootwearFilters({values}: {values: FootwearFilterValues}) {
    const search = useSearchParams(), router = useRouter(), pathname = usePathname();
    const t = useTranslations('FootwearFilters');
    const sizes = search.getAll('talla').filter(Boolean);
    const navigate = (params: URLSearchParams) => {
        params.delete('page');
        router.push(params.size ? `${pathname}?${params}` : pathname, {scroll: false});
    };
    const update = (key: string, value: string) => {
        const params = new URLSearchParams(search);
        if (value) params.set(key, value); else params.delete(key);
        navigate(params);
    };
    const updateSizes = (next: string[]) => {
        const params = new URLSearchParams(search);
        params.delete('talla');
        for (const size of next) params.append('talla', size);
        navigate(params);
    };
    const clear = () => {
        const params = new URLSearchParams(search);
        for (const key of CLEARED_PARAMS) params.delete(key);
        navigate(params);
    };
    const label = (key: 'capellada' | 'suela', value: string) => {
        const known = materialLabelKey(value);
        return known ? t(`materials.${known}`) : capitalize(value);
    };
    const active = FOOTWEAR_FILTER_KEYS.some(key => search.get(key));

    return <div className="space-y-5">
        <SizeFilter title={t('talla')} sizes={filterOptions(values.talla, sizes)} selected={sizes}
                    onToggle={size => updateSizes(toggleSize(sizes, size))}/>
        <ColorFilter title={t('color')} anyLabel={t('any')} colors={colorOptions(values.colors, search.get('color'))}
                     selected={search.get('color') || ''} onChange={value => update('color', value)}/>
        <PillFilter icon={Shapes} title={t('estilo')} anyLabel={t('any')} values={styleOptions(values.estilos, search.get('estilo'))}
                    selected={search.get('estilo') || ''} labelOf={value => {const known = styleLabelKey(value); return known ? t(`styles.${known}`) : capitalize(value.replace(/_/g, ' '));}}
                    onChange={value => update('estilo', value)}/>
        <SelectFilter id="capellada" icon={Layers} title={t('capellada')} anyLabel={t('any')} values={filterOptions(values.capellada, search.get('capellada'))}
                      selected={search.get('capellada') || ''} labelOf={value => label('capellada', value)} onChange={value => update('capellada', value)}/>
        <SelectFilter id="suela" icon={Footprints} title={t('suela')} anyLabel={t('any')} values={filterOptions(values.suela, search.get('suela'))}
                      selected={search.get('suela') || ''} labelOf={value => label('suela', value)} onChange={value => update('suela', value)}/>
        {active && <Button type="button" variant="outline" size="sm" className="w-full" onClick={clear}>{t('clear')}</Button>}
    </div>;
}

/** Título de cada característica con su ícono (decorativo: el lector de pantalla lee solo el texto). */
function FilterTitle({icon: Icon, children, id, htmlFor}: {icon: LucideIcon; children: ReactNode; id?: string; htmlFor?: string}) {
    const content = <><Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true"/>{children}</>;
    const className = 'flex items-center gap-2 text-sm font-medium';
    return htmlFor ? <label htmlFor={htmlFor} className={className}>{content}</label> : <p id={id} className={className}>{content}</p>;
}

const chip = 'border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:font-semibold';

function SizeFilter({title, sizes, selected, onToggle}: {title: string; sizes: string[]; selected: string[]; onToggle: (size: string) => void}) {
    const titleId = useId();
    return <div>
        <FilterTitle icon={Ruler} id={titleId}>{title}</FilterTitle>
        <div className="mt-2 grid grid-cols-5 gap-1.5" role="group" aria-labelledby={titleId}>
            {sizes.map(size => <button key={size} type="button" aria-pressed={selected.includes(size)} onClick={() => onToggle(size)}
                                       className={`${chip} min-h-10 rounded-md px-1 text-sm tabular-nums hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90`}>{size}</button>)}
        </div>
    </div>;
}

function SelectFilter({id, icon, title, anyLabel, values, selected, labelOf, onChange}: {
    id: string; icon: LucideIcon; title: string; anyLabel: string; values: string[]; selected: string; labelOf: (value: string) => string; onChange: (value: string) => void;
}) {
    const items = [{value: '', label: anyLabel}, ...values.map(value => ({value, label: labelOf(value)}))];
    return <div>
        <FilterTitle icon={icon} htmlFor={`footwear-${id}`}>{title}</FilterTitle>
        <Select items={items} value={selected} onValueChange={value => onChange(value || '')}>
            <SelectTrigger id={`footwear-${id}`} className="mt-1.5 w-full"><SelectValue/></SelectTrigger>
            <SelectContent>{items.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
        </Select>
    </div>;
}

/** Elección única en píldoras, como los colores pero sin muestra (estilo, ECOMM-90). Sin valores no se muestra. */
function PillFilter({icon, title, anyLabel, values, selected, labelOf, onChange}: {
    icon: LucideIcon; title: string; anyLabel: string; values: string[]; selected: string; labelOf: (value: string) => string; onChange: (value: string) => void;
}) {
    const titleId = useId();
    if (!values.length) return null;
    const pill = `${chip} inline-flex min-h-9 items-center gap-2 rounded-full px-3 py-1 text-xs hover:bg-accent aria-pressed:bg-primary/10`;
    return <div>
        <FilterTitle icon={icon} id={titleId}>{title}</FilterTitle>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={titleId}>
            <button type="button" className={pill} aria-pressed={!selected} onClick={() => onChange('')}>{anyLabel}</button>
            {values.map(value => {
                const pressed = selected === value;
                return <button key={value} type="button" className={pill} aria-pressed={pressed} onClick={() => onChange(pressed ? '' : value)}>
                    <span>{labelOf(value)}</span>
                    {pressed && <Check className="size-3.5 shrink-0" aria-hidden="true"/>}
                </button>;
            })}
        </div>
    </div>;
}

function ColorFilter({title, anyLabel, colors, selected, onChange}: {
    title: string; anyLabel: string; colors: FootwearColor[]; selected: string; onChange: (value: string) => void;
}) {
    const titleId = useId();
    const pill = `${chip} inline-flex min-h-9 items-center gap-2 rounded-full px-3 py-1 text-xs hover:bg-accent aria-pressed:bg-primary/10`;
    return <div>
        <FilterTitle icon={Palette} id={titleId}>{title}</FilterTitle>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={titleId}>
            <button type="button" className={pill} aria-pressed={!selected} onClick={() => onChange('')}>{anyLabel}</button>
            {colors.map(color => {
                const pressed = selected === color.value;
                const background = swatchBackground(swatchColors(color.name, color.hex ? [{codigo: color.hex}] : null));
                return <button key={color.value} type="button" className={pill} aria-pressed={pressed} onClick={() => onChange(pressed ? '' : color.value)}>
                    {background && <span aria-hidden="true" className="size-5 shrink-0 rounded-full border border-foreground/25 shadow-inner" style={{background}}/>}
                    <span>{color.name}</span>
                    {pressed && <Check className="size-3.5 shrink-0" aria-hidden="true"/>}
                </button>;
            })}
        </div>
    </div>;
}
