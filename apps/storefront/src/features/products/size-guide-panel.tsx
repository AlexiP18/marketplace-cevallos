'use client';

import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {Ruler, Info} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {recommendSize} from '@/features/catalog/model';
import {formatCm, recommendSizeFromChart, type ProductSizeChart} from './size-guide';

/**
 * Recordatorio y ayuda para elegir el número (ECOMM-73). Cada taller usa su propia horma: se recomienda medir el pie
 * y comparar con la tabla del taller. `availableSizes` limita la recomendación a los números que tiene el producto.
 */
export function SizeGuidePanel({chart, availableSizes, onPick}: {
    chart: ProductSizeChart | null;
    availableSizes: string[];
    onPick?: (size: string) => void;
}) {
    const t = useTranslations('Product');
    const locale = useLocale();
    const [open, setOpen] = useState(false);
    const [showTable, setShowTable] = useState(false);
    const [mm, setMm] = useState(245);
    const [unit, setUnit] = useState<'cm' | 'mm'>('cm');
    const usable = chart ? {...chart, sizes: chart.sizes.filter(entry => availableSizes.includes(entry.size))} : null;
    const fromChart = usable && usable.sizes.length ? recommendSizeFromChart(usable, mm) : null;
    const generic = chart ? null : recommendSize(mm);

    return <div className="space-y-3 rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100">
        <p className="flex gap-2">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>
            <span>{t('sizeGuideReminder')}</span>
        </p>
        <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}><Ruler className="size-4" aria-hidden="true"/>{t('measureFoot')}</Button>
            {chart && <Button type="button" variant="ghost" size="sm" aria-expanded={showTable} onClick={() => setShowTable(value => !value)}>
                {showTable ? t('sizeChartHide') : chart.isReference ? t('sizeChartReferenceShow') : t('sizeChartShow', {workshop: chart.workshopName})}
            </Button>}
        </div>
        {!chart && <p className="text-xs">{t('sizeChartMissing')}</p>}
        {chart?.isReference && <p className="text-xs">{t('sizeChartReferenceNote', {workshop: chart.workshopName})}</p>}
        {chart && showTable && <table className="w-full max-w-sm text-xs">
            <caption className="mb-1 text-left font-semibold">{chart.isReference ? t('sizeChartReferenceTitle') : t('sizeChartTitle', {workshop: chart.workshopName})}</caption>
            <thead><tr className="text-left"><th className="py-1 font-medium">{t('sizeColumn')}</th><th className="py-1 font-medium">{t('footLengthColumn')}</th></tr></thead>
            <tbody>{chart.sizes.map(entry => <tr key={entry.size} className="border-t border-amber-300/50">
                <td className="py-1 font-mono">{entry.size}</td>
                <td className="py-1 font-mono">{formatCm(entry.lengthMm, locale)} · {entry.lengthMm} mm</td>
            </tr>)}</tbody>
        </table>}

        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('measureDialogTitle')}</DialogTitle>
                    <DialogDescription>{t('measureDialogHelp')}</DialogDescription>
                </DialogHeader>
                <div className="flex gap-2">
                    {(['cm', 'mm'] as const).map(option => <Button key={option} type="button" size="sm" variant={unit === option ? 'default' : 'outline'} aria-pressed={unit === option} onClick={() => setUnit(option)}>{option}</Button>)}
                </div>
                <label className="block space-y-3 text-sm">
                    <span className="flex justify-between">{t('footLength')}<strong className="font-mono">{unit === 'cm' ? formatCm(mm, locale) : `${mm} mm`}</strong></span>
                    <input type="range" min={100} max={320} step={1} value={mm} aria-label={t('footLengthLabel')} className="min-h-11 w-full accent-primary"
                           onChange={event => setMm(Number(event.target.value))}/>
                </label>
                <div className="rounded-lg border p-4" role="status">
                    {fromChart ? <>
                        <p className="text-xs uppercase tracking-widest text-muted-foreground">{chart!.isReference ? t('recommendedFromReference') : t('recommendedFromChart', {workshop: chart!.workshopName})}</p>
                        <p className="mt-1 text-3xl font-bold">{fromChart.size}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{t('recommendedLength', {length: formatCm(fromChart.lengthMm, locale)})}</p>
                    </> : chart ? <p>{t('noSizeFits')}</p>
                        : <p>{generic ? t('genericRecommendation', {size: generic}) : t('noSizeFits')}</p>}
                    <p className="mt-2 text-xs text-muted-foreground">{t('measureDisclaimer')}</p>
                </div>
                {fromChart && onPick && <Button type="button" onClick={() => { onPick(fromChart.size); setOpen(false); }}>{t('pickSize', {size: fromChart.size})}</Button>}
            </DialogContent>
        </Dialog>
    </div>;
}
