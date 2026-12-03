'use client';

import {useMemo, useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle} from '@/components/ui/dialog';
import {Check, Minus, Plus, Ruler, X} from 'lucide-react';
import {recommendSize} from '@/features/catalog/model';
import {formatCm, normalizeSize, recommendSizeFromChart, type WorkshopSize} from './size-guide';
import {productWhatsappHref, type ProductWhatsappContact} from '@/features/seller/workshops/contact';
import {WhatsappPayLink} from '@/features/checkout/whatsapp-pay-link';

/** Desde este número la tabla se muestra en la columna de adultos, como en la guía de tallas de referencia. */
const ADULT_FROM = 34;

/**
 * «Medir mi pie» (ECOMM-73): pasos para medir el pie, deslizador limitado a la tabla (del 20 al 45 en la de referencia)
 * y tabla de niños y adultos con el número recomendado resaltado. Lo usan la ficha de producto y el catálogo.
 * Con `availableSizes` (ficha) indica si el producto tiene el número; `onPick` lo elige o lo aplica como filtro.
 * `soldOutSizes` son los números del producto sin existencias en la combinación elegida (ECOMM-112).
 * ECOMM-121: cabecera (ícono, título, cerrar) y pie fijos con el contenido desplazable entre ellos; en la ficha, la tabla
 * marca los números que tiene el producto y los agotados.
 */
export function FootMeasureDialog({open, onOpenChange, sizes, source, availableSizes, soldOutSizes, onPick, pickLabel, whatsapp = null, productName}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    sizes: WorkshopSize[];
    /** Origen de la tabla, para el texto de la recomendación. */
    source: {kind: 'reference'} | {kind: 'workshop'; workshopName: string};
    availableSizes?: string[];
    soldOutSizes?: string[];
    onPick?: (size: string) => void;
    pickLabel?: (size: string) => string;
    /** ECOMM-153: si el número no está o está agotado, botón para preguntar al taller por WhatsApp. */
    whatsapp?: ProductWhatsappContact | null;
    productName?: string;
}) {
    const t = useTranslations('Product');
    const locale = useLocale();
    const chart = useMemo(() => [...sizes].sort((a, b) => Number(a.size) - Number(b.size)), [sizes]);
    const hasChart = chart.length > 0;
    const min = hasChart ? chart[0].lengthMm : 220;
    const max = hasChart ? chart[chart.length - 1].lengthMm : 295;
    const [mm, setMm] = useState(240);
    const [unit, setUnit] = useState<'cm' | 'mm'>('cm');
    const [rawInput, setRawInput] = useState<string | null>(null);
    const value = Math.min(max, Math.max(min, mm));
    const clampMm = (next: number) => {
        setRawInput(null);
        setMm(Math.min(max, Math.max(min, Math.round(next))));
    };
    const displayInput = rawInput ?? (unit === 'cm' ? (value / 10).toFixed(1) : String(value));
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
    const offered = new Set(availableSizes?.map(normalizeSize));
    const soldOutSet = new Set(soldOutSizes?.map(normalizeSize));
    const askHref = whatsapp && size !== null
        ? productWhatsappHref(whatsapp.whatsapp, t('sizeAskMessage', {workshop: whatsapp.workshopName, product: productName ?? '', size}))
        : null;
    /** Disponibilidad del número en este producto; sin `availableSizes` (catálogo) no se marca nada. */
    const stock = (entry: string): 'available' | 'soldOut' | 'missing' | null =>
        !availableSizes ? null : !offered.has(entry) ? 'missing' : soldOutSet.has(entry) ? 'soldOut' : 'available';

    return <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
            <header className="flex shrink-0 items-start gap-3 border-b bg-background px-5 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Ruler className="size-5" aria-hidden="true"/></span>
                <div className="min-w-0 flex-1">
                    <DialogTitle className="text-lg font-semibold">{t('measureDialogTitle')}</DialogTitle>
                    <DialogDescription className="mt-0.5 text-sm text-muted-foreground">{t('measureDialogIntro')}</DialogDescription>
                </div>
                <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" className="shrink-0"/>}>
                    <X aria-hidden="true"/><span className="sr-only">{t('measureClose')}</span>
                </DialogClose>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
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
                        {(['cm', 'mm'] as const).map(option => <Button key={option} type="button" size="sm" variant={unit === option ? 'default' : 'outline'} aria-pressed={unit === option} onClick={() => { setRawInput(null); setUnit(option); }}>{option}</Button>)}
                    </div>
                </div>
                <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
                    <p className="font-mono text-2xl font-bold tabular-nums">{show(value)}</p>
                    <div className="inline-flex items-center gap-1.5">
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="min-h-11 min-w-11"
                            aria-label={t('decreaseFootLength')}
                            disabled={value <= min}
                            onClick={() => clampMm(value - 1)}
                        >
                            <Minus className="size-4" aria-hidden="true"/>
                        </Button>
                        <div className="flex items-center rounded-md border border-input bg-background px-2">
                            <input
                                type="number"
                                inputMode="decimal"
                                min={unit === 'cm' ? Number((min / 10).toFixed(1)) : min}
                                max={unit === 'cm' ? Number((max / 10).toFixed(1)) : max}
                                step={unit === 'cm' ? '0.1' : '1'}
                                value={displayInput}
                                aria-label={t('footLengthDirectInput')}
                                className="min-h-11 w-16 bg-transparent text-center font-mono text-sm font-medium tabular-nums outline-none"
                                onChange={event => {
                                    const text = event.target.value;
                                    setRawInput(text);
                                    const parsed = Number(text.replace(',', '.'));
                                    if (Number.isFinite(parsed) && text.trim() !== '') {
                                        const nextMm = Math.round(unit === 'cm' ? parsed * 10 : parsed);
                                        if (nextMm >= min && nextMm <= max) setMm(nextMm);
                                    }
                                }}
                                onBlur={() => {
                                    const parsed = Number(displayInput.replace(',', '.'));
                                    if (Number.isFinite(parsed) && displayInput.trim() !== '') {
                                        clampMm(unit === 'cm' ? parsed * 10 : parsed);
                                    } else {
                                        setRawInput(null);
                                    }
                                }}
                            />
                            <span className="font-mono text-xs text-muted-foreground select-none">{unit}</span>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="min-h-11 min-w-11"
                            aria-label={t('increaseFootLength')}
                            disabled={value >= max}
                            onClick={() => clampMm(value + 1)}
                        >
                            <Plus className="size-4" aria-hidden="true"/>
                        </Button>
                    </div>
                </div>
                <input type="range" min={min} max={max} step={1} value={value} aria-label={t('footLengthLabel')}
                       className="min-h-11 w-full accent-primary" onChange={event => clampMm(Number(event.target.value))}/>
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
                    <p className="mt-1 font-mono text-4xl font-bold tabular-nums">{size}</p>
                    {recommended && <p className="mt-1 text-sm text-muted-foreground">{t('recommendedLength', {length: formatCm(recommended.lengthMm, locale)})}</p>}
                    {!available && availableSizes && availableSizes.length > 0 && <p className="mt-2 text-sm text-destructive">
                        {t('sizeNotAvailable', {size, min: availableSizes[0], max: availableSizes[availableSizes.length - 1]})}
                    </p>}
                    {soldOut && <p className="mt-2 text-sm text-destructive">{t('sizeSoldOut', {size})}</p>}
                    {(soldOut || (!available && availableSizes && availableSizes.length > 0)) && askHref && <div className="mt-3 flex flex-col gap-2 rounded-lg border border-[#0E6F3A]/30 bg-[#0E6F3A]/5 p-3 sm:flex-row sm:items-center sm:justify-between" data-size-whatsapp>
                        <p className="text-sm">{t('sizeAskHint', {workshop: whatsapp!.workshopName})}</p>
                        <WhatsappPayLink href={askHref} label={t('sizeAskWhatsapp')} className="shrink-0"/>
                    </div>}
                </>}
                {!hasChart && <p className="mt-2 text-xs text-muted-foreground">{t('chartUnavailable')}</p>}
                <p className="mt-2 text-xs text-muted-foreground">{t('measureDisclaimer')}</p>
            </div>

            {availableSizes && groups.length > 0 && <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
                <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm bg-emerald-500"/>{t('sizeLegendAvailable')}</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm bg-muted-foreground/40"/>{t('sizeLegendSoldOut')}</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm border"/>{t('sizeLegendMissing')}</span>
            </p>}

            {groups.length > 0 && <div className={`grid gap-3 ${groups.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {groups.map(group => <table key={group.title} className="w-full text-sm">
                    <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">{group.title}</caption>
                    <thead><tr className="bg-primary text-primary-foreground">
                        <th scope="col" className="px-3 py-1.5 text-left font-medium">{t('sizeColumn')}</th>
                        <th scope="col" className="px-3 py-1.5 text-left font-medium">{unit}</th>
                        {availableSizes && <th scope="col" className="px-3 py-1.5 text-left font-medium">{t('sizeStockColumn')}</th>}
                    </tr></thead>
                    <tbody>{group.rows.map(entry => {
                        const current = entry.size === size;
                        const status = stock(entry.size);
                        return <tr key={entry.size} aria-current={current ? 'true' : undefined} data-stock={status ?? undefined}
                                   className={`border-b ${current ? 'bg-primary/15 font-semibold' : status === 'available' ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'even:bg-muted/40'} ${status === 'missing' ? 'text-muted-foreground' : ''}`}>
                            <td className="p-0">
                                <button type="button" className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left font-mono tabular-nums focus-visible:outline-2 focus-visible:outline-primary" onClick={() => clampMm(entry.lengthMm)}
                                        aria-label={t('selectSizeRow', {size: entry.size, length: formatCm(entry.lengthMm, locale)})}>
                                    {status === 'available' ? <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white"><Check className="size-3.5" aria-hidden="true"/></span>
                                        : status ? <span className={`size-5 rounded-full ${status === 'soldOut' ? 'bg-muted-foreground/40' : 'border'}`} aria-hidden="true"/> : null}
                                    {entry.size}
                                </button>
                            </td>
                            <td className="px-3 py-1.5 font-mono tabular-nums">{unit === 'cm' ? formatCm(entry.lengthMm, locale).replace(' cm', '') : entry.lengthMm}</td>
                            {status && <td className={`px-3 py-1.5 text-xs ${status === 'available' ? 'font-semibold text-emerald-700 dark:text-emerald-300' : ''}`}>
                                {status === 'available' ? t('sizeLegendAvailable') : status === 'soldOut' ? t('sizeLegendSoldOut') : t('sizeLegendMissing')}
                            </td>}
                        </tr>;
                    })}</tbody>
                </table>)}
            </div>}
            </div>

            <footer className="flex shrink-0 flex-col gap-3 border-t bg-muted/40 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">{t('measureFooterTip')}</p>
                <div className="flex shrink-0 gap-2">
                    <DialogClose render={<Button type="button" variant="outline"/>}>{t('measureClose')}</DialogClose>
                    {onPick && size !== null && available && !soldOut && <Button type="button" onClick={() => { onPick(size); onOpenChange(false); }}>
                        {pickLabel ? pickLabel(size) : t('pickSize', {size})}
                    </Button>}
                </div>
            </footer>
        </DialogContent>
    </Dialog>;
}
