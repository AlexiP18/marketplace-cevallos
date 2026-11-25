'use client';

import {useId, type ReactNode} from 'react';
import {Check, Footprints, Layers, Palette, Ruler, Shapes, Store, type LucideIcon} from 'lucide-react';
import {usePathname, useRouter} from '@/platform/i18n/navigation';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {swatchBackground, swatchColors} from '@/features/products/option-visuals';
import {
    capitalize, CLEARED_PARAMS, colorOptions, filterOptions, FOOTWEAR_FILTER_KEYS, materialLabelKey, styleLabelKey, styleOptions, toggleSize, toggleValue,
    type FootwearColor, type FootwearFilterValues,
} from './footwear-filter-options';

/**
 * «Características del calzado» en compra al detal (ECOMM-80): talla, color, estilo, capellada y suela, con los valores
 * del calzado que se está viendo. Las tallas se eligen en bloques, varias a la vez (ECOMM-81); los colores, con su
 * círculo, y el estilo, en píldoras como los colores (ECOMM-90).
 */
export function FootwearFilters({values, workshops}: {values: FootwearFilterValues; workshops?: Array<{slug: string; name: string}>}) {
    const search = useSearchParams(), router = useRouter(), pathname = usePathname();
    const t = useTranslations('FootwearFilters');
    const sizes = search.getAll('talla').filter(Boolean);
    const soles = search.getAll('suela').filter(Boolean);
    const navigate = (params: URLSearchParams) => {
        params.delete('page');
        router.push(params.size ? `${pathname}?${params}` : pathname, {scroll: false});
    };
    const update = (key: string, value: string) => {
        const params = new URLSearchParams(search);
        if (value) params.set(key, value); else params.delete(key);
        navigate(params);
    };
    const updateList = (key: 'talla' | 'suela', next: string[]) => {
        const params = new URLSearchParams(search);
        params.delete(key);
        for (const value of next) params.append(key, value);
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
    const active = FOOTWEAR_FILTER_KEYS.some(key => search.get(key)) || Boolean(workshops && search.get('taller'));

    return <div className="space-y-5">
        <SizeFilter title={t('talla')} sizes={filterOptions(values.talla, sizes)} selected={sizes}
                    onToggle={size => updateList('talla', toggleSize(sizes, size))}/>
        <ColorFilter title={t('color')} anyLabel={t('any')} colors={colorOptions(values.colors, search.get('color'))}
                     selected={search.get('color') || ''} onChange={value => update('color', value)}/>
        <PillFilter icon={Shapes} title={t('estilo')} anyLabel={t('any')} values={styleOptions(values.estilos, search.get('estilo'))}
                    selected={search.get('estilo') || ''} labelOf={value => {const known = styleLabelKey(value); return known ? t(`styles.${known}`) : capitalize(value.replace(/_/g, ' '));}}
                    onChange={value => update('estilo', value)}/>
        <SelectFilter id="capellada" icon={Layers} title={t('capellada')} anyLabel={t('any')} values={filterOptions(values.capellada, search.get('capellada'))}
                      selected={search.get('capellada') || ''} labelOf={value => label('capellada', value)} onChange={value => update('capellada', value)}/>
        {/* ECOMM-117: varias suelas a la vez; la variante debe tener una de ellas. */}
        <MultiPillFilter icon={Footprints} title={t('suela')} hint={t('multiple')} values={filterOptions(values.suela, soles)}
                         selected={soles} labelOf={value => label('suela', value)} onToggle={value => updateList('suela', toggleValue(soles, value))}/>
        {workshops && workshops.length > 0 && <SelectFilter id="taller" icon={Store} title={t('taller')} anyLabel={t('anyWorkshop')}
                      values={workshops.map(workshop => workshop.slug)} selected={search.get('taller') || ''}
                      labelOf={slug => workshops.find(workshop => workshop.slug === slug)?.name ?? slug} onChange={value => update('taller', value)}/>}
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

/** Elección múltiple en píldoras (suela, ECOMM-117): cada una se marca o desmarca sin quitar las demás. */
function MultiPillFilter({icon, title, hint, values, selected, labelOf, onToggle}: {
    icon: LucideIcon; title: string; hint: string; values: string[]; selected: string[]; labelOf: (value: string) => string; onToggle: (value: string) => void;
}) {
    const titleId = useId();
    if (!values.length) return null;
    const pill = `${chip} inline-flex min-h-9 items-center gap-2 rounded-full px-3 py-1 text-xs hover:bg-accent aria-pressed:bg-primary/10`;
    return <div>
        <FilterTitle icon={icon} id={titleId}>{title} <span className="font-normal text-muted-foreground">· {hint}</span></FilterTitle>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={titleId}>
            {values.map(value => {
                const pressed = selected.includes(value);
                return <button key={value} type="button" className={pill} aria-pressed={pressed} onClick={() => onToggle(value)}>
                    <span>{labelOf(value)}</span>
                    {pressed && <Check className="size-3.5 shrink-0" aria-hidden="true"/>}
                </button>;
            })}
        </div>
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
