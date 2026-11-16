'use client';

import {useId} from 'react';
import {Check} from 'lucide-react';
import {usePathname, useRouter} from '@/platform/i18n/navigation';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {swatchBackground, swatchColors} from '@/features/products/option-visuals';
import {
    capitalize, CLEARED_PARAMS, colorOptions, filterOptions, FOOTWEAR_FILTER_KEYS, materialLabelKey,
    type FootwearColor, type FootwearFilterValues,
} from './footwear-filter-options';

/**
 * «Características del calzado» en compra al detal (ECOMM-80): talla, color, capellada y suela, con los valores del
 * calzado que se está viendo. Los colores se muestran con su círculo, tal como los registró cada taller.
 */
export function FootwearFilters({values}: {values: FootwearFilterValues}) {
    const search = useSearchParams(), router = useRouter(), pathname = usePathname();
    const t = useTranslations('FootwearFilters');
    const navigate = (params: URLSearchParams) => router.push(params.size ? `${pathname}?${params}` : pathname, {scroll: false});
    const update = (key: string, value: string) => {
        const params = new URLSearchParams(search);
        if (value) params.set(key, value); else params.delete(key);
        params.delete('page');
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
        <SelectFilter id="talla" title={t('talla')} anyLabel={t('any')} values={filterOptions(values.talla, search.get('talla'))}
                      selected={search.get('talla') || ''} labelOf={value => value} onChange={value => update('talla', value)}/>
        <ColorFilter title={t('color')} anyLabel={t('any')} colors={colorOptions(values.colors, search.get('color'))}
                     selected={search.get('color') || ''} onChange={value => update('color', value)}/>
        <SelectFilter id="capellada" title={t('capellada')} anyLabel={t('any')} values={filterOptions(values.capellada, search.get('capellada'))}
                      selected={search.get('capellada') || ''} labelOf={value => label('capellada', value)} onChange={value => update('capellada', value)}/>
        <SelectFilter id="suela" title={t('suela')} anyLabel={t('any')} values={filterOptions(values.suela, search.get('suela'))}
                      selected={search.get('suela') || ''} labelOf={value => label('suela', value)} onChange={value => update('suela', value)}/>
        {active && <Button type="button" variant="outline" size="sm" className="w-full" onClick={clear}>{t('clear')}</Button>}
    </div>;
}

function SelectFilter({id, title, anyLabel, values, selected, labelOf, onChange}: {
    id: string; title: string; anyLabel: string; values: string[]; selected: string; labelOf: (value: string) => string; onChange: (value: string) => void;
}) {
    const items = [{value: '', label: anyLabel}, ...values.map(value => ({value, label: labelOf(value)}))];
    return <div className="text-sm">
        <label htmlFor={`footwear-${id}`} className="font-medium">{title}</label>
        <Select items={items} value={selected} onValueChange={value => onChange(value || '')}>
            <SelectTrigger id={`footwear-${id}`} className="mt-1.5 w-full"><SelectValue/></SelectTrigger>
            <SelectContent>{items.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
        </Select>
    </div>;
}

const chip = 'inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:font-medium';

function ColorFilter({title, anyLabel, colors, selected, onChange}: {
    title: string; anyLabel: string; colors: FootwearColor[]; selected: string; onChange: (value: string) => void;
}) {
    const titleId = useId();
    return <div className="text-sm">
        <p id={titleId} className="font-medium">{title}</p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={titleId}>
            <button type="button" className={chip} aria-pressed={!selected} onClick={() => onChange('')}>{anyLabel}</button>
            {colors.map(color => {
                const pressed = selected === color.value;
                const background = swatchBackground(swatchColors(color.name, color.hex ? [{codigo: color.hex}] : null));
                return <button key={color.value} type="button" className={chip} aria-pressed={pressed} onClick={() => onChange(pressed ? '' : color.value)}>
                    {background && <span aria-hidden="true" className="size-5 shrink-0 rounded-full border border-foreground/25 shadow-inner" style={{background}}/>}
                    <span>{color.name}</span>
                    {pressed && <Check className="size-3.5 shrink-0" aria-hidden="true"/>}
                </button>;
            })}
        </div>
    </div>;
}
