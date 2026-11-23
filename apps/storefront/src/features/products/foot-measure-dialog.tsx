'use client';

import {useMemo, useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {recommendSize} from '@/features/catalog/model';
import {formatCm, normalizeSize, recommendSizeFromChart, type WorkshopSize} from './size-guide';

/** Desde este número la tabla se muestra en la columna de adultos, como en la guía de tallas de referencia. */
const ADULT_FROM = 34;

/**
 * «Medir mi pie» (ECOMM-73): pasos para medir el pie, deslizador limitado a la tabla (del 20 al 45 en la de referencia)
 * y tabla de niños y adultos con el número recomendado resaltado. Lo usan la ficha de producto y el catálogo.
 * Con `availableSizes` (ficha) indica si el producto tiene el número; `onPick` lo elige o lo aplica como filtro.
 * `soldOutSizes` son los números del producto sin existencias en la combinación elegida (ECOMM-112).
 */
export function FootMeasureDialog({open, onOpenChange, sizes, source, availableSizes, soldOutSizes, onPick, pickLabel}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    sizes: WorkshopSize[];
    /** Origen de la tabla, para el texto de la recomendación. */
    source: {kind: 'reference'} | {kind: 'workshop'; workshopName: string};
    availableSizes?: string[];
    soldOutSizes?: string[];
    onPick?: (size: string) => void;
    pickLabel?: (size: string) => string;
}) {
    const t = useTranslations('Product');
    const locale = useLocale();
    const chart = useMemo(() => [...sizes].sort((a, b) => Number(a.size) - Number(b.size)), [sizes]);
    const hasChart = chart.length > 0;
    const min = hasChart ? chart[0].lengthMm : 220;
    const max = hasChart ? chart[chart.length - 1].lengthMm : 295;
    const [mm, setMm] = useState(240);
    const [unit, setUnit] = useState<'cm' | 'mm'>('cm');
    const value = Math.min(max, Math.max(min, mm));
    const recommended = hasChart ? recommendSizeFromChart({workshopName: '', isReference: true, sizes: chart}, value) : null;
    const generic = hasChart ? null : recommendSize(value);
    const size = recommended?.size ?? (generic === null ? null : String(generic));
    const available = !availableSizes || (size !== null && availableSizes.map(normalizeSize).includes(size));
    const soldOut = available && size !== null && !!soldOutSizes?.map(normalizeSize).includes(size);
    const groups = [
        {title: t('kidsColumn'), rows: chart.filter(entry => Number(entry.size) < ADULT_FROM)},
        {title: t('adultsColumn'), rows: chart.filter(entry => Number(entry.size) >= ADULT_FROM)},
    ].filter(group => group.rows.length);
    const steps = [t('measureStep1'), t('measureStep2'), t('measureStep3')];
    const show = (lengthMm: number) => (unit === 'cm' ? formatCm(lengthMm, locale) : `${lengthMm} mm`);

    return <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
                <DialogTitle>{t('measureDialogTitle')}</DialogTitle>
                <DialogDescription>{t('measureDialogIntro')}</DialogDescription>
            </DialogHeader>

            <ol className="grid gap-2 sm:grid-cols-3">
                {steps.map((step, index) => <li key={index} className="rounded-lg border bg-muted/40 p-3 text-sm">
                    <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-primary">{t('measureStepLabel', {step: index + 1})}</span>
                    {step}
                </li>)}
            </ol>

            <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{t('footLength')}</span>
                    <div className="flex gap-1">
                        {(['cm', 'mm'] as const).map(option => <Button key={option} type="button" size="sm" variant={unit === option ? 'default' : 'outline'} aria-pressed={unit === option} onClick={() => setUnit(option)}>{option}</Button>)}
                    </div>
                </div>
                <p className="text-center font-mono text-2xl font-bold">{show(value)}</p>
                <input type="range" min={min} max={max} step={1} value={value} aria-label={t('footLengthLabel')}
                       className="min-h-11 w-full accent-primary" onChange={event => setMm(Number(event.target.value))}/>
                {hasChart && <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{t('sizeEdge', {size: chart[0].size, length: show(min)})}</span>
                    <span>{t('sizeEdge', {size: chart[chart.length - 1].size, length: show(max)})}</span>
                </div>}
            </div>

            <div className="rounded-lg border-2 border-primary/40 p-4" role="status">
                {size === null ? <p>{t('measureConsult')}</p> : <>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">
                        {!hasChart ? t('recommendedGeneric') : source.kind === 'reference' ? t('recommendedFromReference') : t('recommendedFromChart', {workshop: source.workshopName})}
                    </p>
                    <p className="mt-1 text-4xl font-bold">{size}</p>
                    {recommended && <p className="mt-1 text-sm text-muted-foreground">{t('recommendedLength', {length: formatCm(recommended.lengthMm, locale)})}</p>}
                    {!available && availableSizes && availableSizes.length > 0 && <p className="mt-2 text-sm text-destructive">
                        {t('sizeNotAvailable', {size, min: availableSizes[0], max: availableSizes[availableSizes.length - 1]})}
                    </p>}
                    {soldOut && <p className="mt-2 text-sm text-destructive">{t('sizeSoldOut', {size})}</p>}
                </>}
                {!hasChart && <p className="mt-2 text-xs text-muted-foreground">{t('chartUnavailable')}</p>}
                <p className="mt-2 text-xs text-muted-foreground">{t('measureDisclaimer')}</p>
            </div>

            {groups.length > 0 && <div className={`grid gap-3 ${groups.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {groups.map(group => <table key={group.title} className="w-full text-sm">
                    <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">{group.title}</caption>
                    <thead><tr className="bg-primary text-primary-foreground">
                        <th scope="col" className="px-3 py-1.5 text-left font-medium">{t('sizeColumn')}</th>
                        <th scope="col" className="px-3 py-1.5 text-left font-medium">{unit}</th>
                    </tr></thead>
                    <tbody>{group.rows.map(entry => {
                        const current = entry.size === size;
                        return <tr key={entry.size} aria-current={current ? 'true' : undefined}
                                   className={`border-b ${current ? 'bg-primary/15 font-semibold' : 'even:bg-muted/40'}`}>
                            <td className="p-0">
                                <button type="button" className="w-full px-3 py-1.5 text-left font-mono" onClick={() => setMm(entry.lengthMm)}
                                        aria-label={t('selectSizeRow', {size: entry.size, length: formatCm(entry.lengthMm, locale)})}>{entry.size}</button>
                            </td>
                            <td className="px-3 py-1.5 font-mono">{unit === 'cm' ? formatCm(entry.lengthMm, locale).replace(' cm', '') : entry.lengthMm}</td>
                        </tr>;
                    })}</tbody>
                </table>)}
            </div>}

            {onPick && size !== null && available && !soldOut && <Button type="button" className="w-full" onClick={() => { onPick(size); onOpenChange(false); }}>
                {pickLabel ? pickLabel(size) : t('pickSize', {size})}
            </Button>}
        </DialogContent>
    </Dialog>;
}
