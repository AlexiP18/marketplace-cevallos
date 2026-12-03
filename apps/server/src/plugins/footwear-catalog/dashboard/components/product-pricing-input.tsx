import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tabs, TabsContent, TabsList, TabsTrigger } from '@vendure/dashboard';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { rangeLabel, type Vocabulary, type VocabularyKind } from '../../catalog-vocabulary';
import { sortPriceRows } from './price-sort';
import { DecimalCentsInput, PriceAdjustedMultiInput, ProductBasePriceInput } from './price-adjusted-multi-input';
import { useWorkshopVocabulary, WorkshopVocabularyManager } from './workshop-vocabulary';

type Extra = { nombre: string; ajuste: number };
type Adjustment = { ajuste?: number; rangoTalla?: string; capellada?: string; suela?: string };
type PriceOption = { value: string; label: string; amount: number };
type PriceHeader = 'rangoTallas' | 'capellada' | 'suela';

type SortState = { header: PriceHeader; column: number; direction: 'asc' | 'desc' } | null;

/** ECOMM-186: opciones de cada ajuste: comunes más las propias del taller. */
const fields = {
    rangoTallas: { adjustmentsField: 'ajustesRangoTalla', optionField: 'rangoTalla', kind: 'RANGO_TALLA' as VocabularyKind, title: 'Ajuste por rango de talla' },
    capellada: { adjustmentsField: 'ajustesCapellada', optionField: 'capellada', kind: 'CAPELLADA' as VocabularyKind, title: 'Ajuste por capellada' },
    suela: { adjustmentsField: 'ajustesSuela', optionField: 'suela', kind: 'SUELA' as VocabularyKind, title: 'Ajuste por suela' },
};

function optionsFor(field: keyof typeof fields, vocabulary: Vocabulary) {
    if (field === 'rangoTallas') return vocabulary.ranges.map(range => ({ value: range.value, label: rangeLabel(range) }));
    return field === 'capellada' ? vocabulary.capelladas : vocabulary.suelas;
}

/**
 * ECOMM-185: precios en un bloque propio (antes compartía tarjeta con los colores). Las columnas de precios estimados
 * se ordenan de menor a mayor o al revés al hacer clic en su encabezado.
 */
export function ProductPricingBlock() {
    const form = useFormContext();
    const disabled = false;
    const prefix = 'customFields';
    const basePath = `${prefix}.precioBase`;
    const value = form.watch(basePath);
    const onChange = (cents: number) => form.setValue(basePath, cents, { shouldDirty: true, shouldValidate: true });
    const { vocabulary } = useWorkshopVocabulary();
    const [sort, setSort] = useState<SortState>(null);
    const fieldProps = (field: keyof typeof fields) => {
        const config = fields[field];
        const path = `${prefix}.${field}`;
        return {
            ...config,
            options: optionsFor(field, vocabulary),
            name: path,
            value: form.watch(path),
            disabled,
            onChange: (next: string[]) => form.setValue(path, next, { shouldDirty: true, shouldValidate: true }),
        };
    };
    const extrasPath = `${prefix}.extrasPrecio`;
    const extras: Extra[] = form.watch(extrasPath) ?? [];
    const setExtras = (next: Extra[]) => form.setValue(extrasPath, next, { shouldDirty: true, shouldValidate: true });
    const marginPath = `${prefix}.margenGanancia`;
    const margin = Number(form.watch(marginPath) ?? 0);
    const extraTotal = extras.reduce((total, extra) => total + (extra.ajuste ?? 0), 0);
    const money = (amount: number) => new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(amount / 100);
    const selectedAdjustments = (field: keyof typeof fields): PriceOption[] => {
        const config = fields[field];
        const selected = form.watch(`${prefix}.${field}`) as string[] | undefined;
        const adjustments = (form.watch(`${prefix}.${config.adjustmentsField}`) as Adjustment[] | undefined) ?? [];
        const options = optionsFor(field, vocabulary).filter(option => selected?.includes(option.value)).map(option => ({
            value: option.value,
            label: option.label,
            amount: adjustments.find(item => item[config.optionField] === option.value)?.ajuste ?? 0,
        }));
        return options.length ? options : [{ value: 'sin-ajuste', label: 'Sin ajuste', amount: 0 }];
    };
    const rangePrices = selectedAdjustments('rangoTallas');
    const upperPrices = selectedAdjustments('capellada');
    const solePrices = selectedAdjustments('suela');
    const [selectedRange, setSelectedRange] = useState('');
    const [selectedUpper, setSelectedUpper] = useState('');
    const [selectedSole, setSelectedSole] = useState('');
    const activeRange = rangePrices.find(option => option.value === selectedRange) ?? rangePrices[0];
    const activeUpper = upperPrices.find(option => option.value === selectedUpper) ?? upperPrices[0];
    const activeSole = solePrices.find(option => option.value === selectedSole) ?? solePrices[0];
    const estimatedPrice = (range: { amount: number }, upper: { amount: number }, sole: { amount: number }) =>
        Math.round(((typeof value === 'number' ? value : 0) + range.amount + upper.amount + sole.amount + extraTotal) * (1 + margin / 10000));
    const columnsByHeader: Record<PriceHeader, PriceOption[]> = { rangoTallas: rangePrices, capellada: upperPrices, suela: solePrices };
    const matrixRows: Record<PriceHeader, Array<{ label: string; prices: number[] }>> = {
        rangoTallas: upperPrices.flatMap(upper => solePrices.map(sole => ({ label: `${upper.label} · ${sole.label}`, prices: rangePrices.map(range => estimatedPrice(range, upper, sole)) }))),
        capellada: rangePrices.flatMap(range => solePrices.map(sole => ({ label: `${range.label} · ${sole.label}`, prices: upperPrices.map(upper => estimatedPrice(range, upper, sole)) }))),
        suela: rangePrices.flatMap(range => upperPrices.map(upper => ({ label: `${range.label} · ${upper.label}`, prices: solePrices.map(sole => estimatedPrice(range, upper, sole)) }))),
    };
    const rowLabelByHeader: Record<PriceHeader, string> = { rangoTallas: 'Capellada · Suela', capellada: 'Rango de talla · Suela', suela: 'Rango de talla · Capellada' };

    const toggleSort = (header: PriceHeader, column: number) => setSort(current =>
        current?.header === header && current.column === column ? { header, column, direction: current.direction === 'asc' ? 'desc' : 'asc' } : { header, column, direction: 'asc' });
    const section = (field: keyof typeof fields) => <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">{fields[field].title}</h3>
            <WorkshopVocabularyManager kind={fields[field].kind} disabled={disabled} />
        </div>
        <PriceAdjustedMultiInput {...fieldProps(field)} />
    </section>;

    return <div className="product-pricing-block" data-product-pricing>
            <div className="space-y-6">
                <p className="text-sm text-muted-foreground">Define el precio base y los ajustes según las características del calzado. Si falta una suela, capellada o rango, usa «Administrar».</p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] lg:items-end">
                    <label className="block text-sm font-medium">
                        <span className="mb-1 block">Precio base (USD)</span>
                        <ProductBasePriceInput value={value} onChange={onChange} disabled={disabled} />
                    </label>
                    <label className="text-sm font-medium"><span className="block">Margen (%)</span>
                        <DecimalCentsInput
                            value={margin}
                            min="0"
                            disabled={disabled}
                            onChange={cents => form.setValue(marginPath, cents, { shouldDirty: true, shouldValidate: true })}
                            ariaLabel="Margen de ganancia (%)"
                            className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-right"
                        />
                    </label>
                    <div className="rounded-md border bg-muted/30 px-4 py-2 text-sm sm:col-span-2 lg:col-span-1">
                        <div className="text-muted-foreground">Extras acumulados</div>
                        <strong className="text-base">{money(extraTotal)}</strong>
                        <div className="text-xs text-muted-foreground">Se suma una vez a cada precio estimado.</div>
                    </div>
                </div>
                <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
                    <div className="space-y-6">
                        {section('rangoTallas')}
                        {section('capellada')}
                    </div>
                    <div className="space-y-6">
                        {section('suela')}
                        <section className="space-y-2">
                            <h3 className="text-sm font-medium">Extras u otros ajustes</h3>
                            {extras.length > 0 && <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,7rem)_auto] gap-2 text-xs text-muted-foreground" aria-hidden="true"><span>Concepto</span><span className="text-right">Ajuste (USD)</span><span className="w-14" /></div>}
                            {extras.map((extra, index) => <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,7rem)_auto] items-center gap-2">
                                <input value={extra.nombre} disabled={disabled} aria-label={`Concepto del extra ${index + 1}`} onChange={event => setExtras(extras.map((item, itemIndex) => itemIndex === index ? { ...item, nombre: event.target.value } : item))} placeholder="Ej.: Plantilla de gel" className="h-9 w-full min-w-0 rounded-md border bg-background px-3" />
                                <DecimalCentsInput
                                    value={extra.ajuste}
                                    allowNegative
                                    disabled={disabled}
                                    onChange={cents => setExtras(extras.map((item, itemIndex) => itemIndex === index ? { ...item, ajuste: cents } : item))}
                                    ariaLabel={`Ajuste de ${extra.nombre || 'extra'}`}
                                    className="h-9 w-full min-w-0 rounded-md border bg-background px-2 text-right"
                                />
                                <button type="button" disabled={disabled} onClick={() => setExtras(extras.filter((_, itemIndex) => itemIndex !== index))} className="h-9 w-14 text-sm text-destructive hover:underline">Quitar</button>
                            </div>)}
                            <button type="button" disabled={disabled} onClick={() => setExtras([...extras, { nombre: '', ajuste: 0 }])} className="rounded-md border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Agregar extra</button>
                        </section>
                    </div>
                </div>
                <section className="space-y-2">
                    <h3 className="text-sm font-medium">Precios estimados por configuración</h3>
                    <Tabs defaultValue="general">
                        <TabsList>
                            <TabsTrigger value="general">Vista general</TabsTrigger>
                            <TabsTrigger value="especifica">Vista específica</TabsTrigger>
                        </TabsList>
                        <TabsContent value="general" className="mt-3">
                            <Tabs defaultValue="capellada">
                                <TabsList className="h-auto max-w-full flex-wrap justify-start">
                                    <TabsTrigger value="capellada">Columnas: capellada</TabsTrigger>
                                    <TabsTrigger value="suela">Columnas: suela</TabsTrigger>
                                </TabsList>
                                {(['capellada', 'suela'] as PriceHeader[]).map(header => <TabsContent key={header} value={header} className="mt-3">
                                    <div className="overflow-x-auto rounded-md border">
                                        <table className="w-full text-sm">
                                            <thead className="bg-muted/50 text-left text-muted-foreground"><tr><th scope="col" className="px-3 py-2 font-medium">{rowLabelByHeader[header]}</th>{columnsByHeader[header].map((column, index) => {
                                                const direction = sort?.header === header && sort.column === index ? sort.direction : undefined;
                                                const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
                                                return <th key={column.value} scope="col" className="px-1 py-1 text-right font-medium" aria-sort={direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none'}>
                                                    <button type="button" onClick={() => toggleSort(header, index)} className="inline-flex min-h-8 items-center gap-1 rounded px-2 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                                        title={direction === 'asc' ? 'Ordenado de menor a mayor. Clic para invertir.' : direction === 'desc' ? 'Ordenado de mayor a menor. Clic para invertir.' : 'Ordenar por este precio'}>
                                                        {column.label}<Icon className="size-3.5 shrink-0" aria-hidden="true" />
                                                    </button>
                                                </th>;
                                            })}</tr></thead>
                                            <tbody>{sortPriceRows(matrixRows[header], sort?.header === header ? sort.column : undefined, sort?.header === header ? sort.direction : undefined).map(row => <tr key={row.label} className="border-t"><td className="px-3 py-2">{row.label}</td>{row.prices.map((price, index) => <td key={columnsByHeader[header][index].value} className="px-3 py-2 text-right font-medium">{money(price)}</td>)}</tr>)}</tbody>
                                        </table>
                                    </div>
                                </TabsContent>)}
                            </Tabs>
                        </TabsContent>
                        <TabsContent value="especifica" className="mt-3 space-y-4">
                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="space-y-1">
                                    <span className="block text-xs font-medium text-muted-foreground">Rango de talla</span>
                                    <Select value={activeRange.value} onValueChange={next => { if (next != null) setSelectedRange(String(next)); }} items={Object.fromEntries(rangePrices.map(option => [option.value, option.label]))}>
                                        <SelectTrigger className="w-full" aria-label="Rango de talla para precio estimado"><SelectValue /></SelectTrigger>
                                        <SelectContent>{rangePrices.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1">
                                    <span className="block text-xs font-medium text-muted-foreground">Capellada</span>
                                    <Select value={activeUpper.value} onValueChange={next => { if (next != null) setSelectedUpper(String(next)); }} items={Object.fromEntries(upperPrices.map(option => [option.value, option.label]))}>
                                        <SelectTrigger className="w-full" aria-label="Capellada para precio estimado"><SelectValue /></SelectTrigger>
                                        <SelectContent>{upperPrices.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1">
                                    <span className="block text-xs font-medium text-muted-foreground">Suela</span>
                                    <Select value={activeSole.value} onValueChange={next => { if (next != null) setSelectedSole(String(next)); }} items={Object.fromEntries(solePrices.map(option => [option.value, option.label]))}>
                                        <SelectTrigger className="w-full" aria-label="Suela para precio estimado"><SelectValue /></SelectTrigger>
                                        <SelectContent>{solePrices.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="rounded-md border bg-muted/30 px-4 py-3 text-sm">
                                <div className="text-muted-foreground">Precio para esta configuración</div>
                                <strong className="text-xl">{money(estimatedPrice(activeRange, activeUpper, activeSole))}</strong>
                            </div>
                        </TabsContent>
                    </Tabs>
                </section>
            </div>
    </div>;
}
