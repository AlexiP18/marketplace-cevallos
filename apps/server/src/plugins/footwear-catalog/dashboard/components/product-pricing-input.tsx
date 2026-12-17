import { Card, CardContent, CardHeader, CardTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tabs, TabsContent, TabsList, TabsTrigger } from '@vendure/dashboard';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { rangeLabel, visibleOptions, type Vocabulary, type VocabularyKind } from '../../catalog-vocabulary';
import { MissingHint, RequiredMark, useMissingProductData } from './product-required';
import { sortPriceRows } from './price-sort';
import { DecimalCentsInput, PriceAdjustedMultiInput, ProductBasePriceInput } from './price-adjusted-multi-input';
import { useWorkshopVocabulary, WorkshopVocabularyManager } from './workshop-vocabulary';
import { usePriceTax } from './price-tax';
import { configurationCost, MATERIAL_FULL, priceBreakdown } from './variant-grid';
import { Link } from '@tanstack/react-router';

type Extra = { nombre: string; ajuste: number };
type Adjustment = { ajuste?: number; factorMaterial?: number | null; rangoTalla?: string; capellada?: string; suela?: string };
/** ECOMM-238: `factor` es el porcentaje de material del rango (en centésimas de punto); en capellada y suela no se usa. */
type PriceOption = { value: string; label: string; amount: number; factor: number };
type PriceHeader = 'rangoTallas' | 'capellada' | 'suela';

type SortState = { header: PriceHeader; column: number; direction: 'asc' | 'desc' } | null;

/** ECOMM-186: opciones de cada ajuste: comunes más las propias del taller. */
const fields = {
    rangoTallas: { adjustmentsField: 'ajustesRangoTalla', optionField: 'rangoTalla', kind: 'RANGO_TALLA' as VocabularyKind, title: 'Ajuste por rango de talla' },
    capellada: { adjustmentsField: 'ajustesCapellada', optionField: 'capellada', kind: 'CAPELLADA' as VocabularyKind, title: 'Ajuste por capellada' },
    suela: { adjustmentsField: 'ajustesSuela', optionField: 'suela', kind: 'SUELA' as VocabularyKind, title: 'Ajuste por suela' },
};

/**
 * Opciones de cada ajuste: las visibles del taller, más las ocultas o heredadas que el producto ya tiene (ECOMM-187: la
 * capellada «Otro» ya no se ofrece, pero se muestra en los productos que la tienen para poder quitarla).
 */
function optionsFor(field: keyof typeof fields, vocabulary: Vocabulary, selected: readonly string[] | undefined) {
    if (field === 'rangoTallas') return visibleOptions(vocabulary.ranges, 'RANGO_TALLA', selected).map(range => ({ value: range.value, label: 'from' in range ? rangeLabel(range) : range.label }));
    return visibleOptions(field === 'capellada' ? vocabulary.capelladas : vocabulary.suelas, fields[field].kind, selected);
}

type PricingTab = keyof typeof fields | 'extras';
const PRICING_TABS: Array<{ value: PricingTab; label: string }> = [
    { value: 'rangoTallas', label: 'Rangos de talla' }, { value: 'capellada', label: 'Capellada' }, { value: 'suela', label: 'Suela' }, { value: 'extras', label: 'Extras' },
];

const MISSING_TEXT: Record<keyof typeof fields, string> = { rangoTallas: 'Elige al menos un rango de talla.', capellada: 'Elige al menos una capellada.', suela: 'Elige al menos una suela.' };

/**
 * ECOMM-185: precios en un bloque propio (antes compartía tarjeta con los colores). Las columnas de precios estimados
 * se ordenan de menor a mayor o al revés al hacer clic en su encabezado. ECOMM-195: el bloque ocupa el ancho completo
 * al final de la ficha (catalog-fields.css); arriba van el precio base y el margen, y los ajustes en pestañas.
 */
export function ProductPricingBlock() {
    const form = useFormContext();
    const disabled = false;
    const prefix = 'customFields';
    const basePath = `${prefix}.precioBase`;
    const value = form.watch(basePath);
    const onChange = (cents: number) => form.setValue(basePath, cents, { shouldDirty: true, shouldValidate: true });
    const { vocabulary } = useWorkshopVocabulary();
    const { missing } = useMissingProductData();
    const [sort, setSort] = useState<SortState>(null);
    const [tab, setTab] = useState<PricingTab>('rangoTallas');
    // Al intentar guardar con datos faltantes, se abre la primera pestaña que los tiene.
    const firstMissing = (['rangoTallas', 'capellada', 'suela'] as const).find(field => missing.has(field));
    useEffect(() => { if (firstMissing) setTab(firstMissing); }, [firstMissing]);
    const fieldProps = (field: keyof typeof fields) => {
        const config = fields[field];
        const path = `${prefix}.${field}`;
        return {
            ...config,
            options: optionsFor(field, vocabulary, form.watch(path)),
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
        const options = optionsFor(field, vocabulary, selected).filter(option => selected?.includes(option.value)).map(option => {
            const saved = adjustments.find(item => item[config.optionField] === option.value);
            return { value: option.value, label: option.label, amount: saved?.ajuste ?? 0, factor: field === 'rangoTallas' ? saved?.factorMaterial ?? MATERIAL_FULL : MATERIAL_FULL };
        });
        return options.length ? options : [{ value: 'sin-ajuste', label: 'Sin ajuste', amount: 0, factor: MATERIAL_FULL }];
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
    // ECOMM-208: costo + margen = precio sin IVA; + IVA del almacén = PVP. Las tablas muestran el PVP.
    const { tax } = usePriceTax();
    const ratePercent = tax?.ratePercent ?? 0;
    const rateText = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 }).format(ratePercent);
    // ECOMM-238: el mismo cálculo que la variante guardada (variant-grid.ts): el porcentaje del rango escala capellada y suela.
    const breakdownFor = (range: PriceOption, upper: PriceOption, sole: PriceOption) => priceBreakdown(configurationCost({
        base: typeof value === 'number' ? value : 0, rangeAdjustment: range.amount, materialFactor: range.factor, upper: upper.amount, sole: sole.amount, extras: extraTotal,
    }), margin, ratePercent);
    const estimatedPrice = (range: PriceOption, upper: PriceOption, sole: PriceOption) => breakdownFor(range, upper, sole).pvp;
    const percentText = (basis: number) => new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 }).format(basis / 100);
    const active = breakdownFor(activeRange, activeUpper, activeSole);
    const columnsByHeader: Record<PriceHeader, PriceOption[]> = { rangoTallas: rangePrices, capellada: upperPrices, suela: solePrices };
    const matrixRows: Record<PriceHeader, Array<{ label: string; prices: number[] }>> = {
        rangoTallas: upperPrices.flatMap(upper => solePrices.map(sole => ({ label: `${upper.label} · ${sole.label}`, prices: rangePrices.map(range => estimatedPrice(range, upper, sole)) }))),
        capellada: rangePrices.flatMap(range => solePrices.map(sole => ({ label: `${range.label} · ${sole.label}`, prices: upperPrices.map(upper => estimatedPrice(range, upper, sole)) }))),
        suela: rangePrices.flatMap(range => upperPrices.map(upper => ({ label: `${range.label} · ${upper.label}`, prices: solePrices.map(sole => estimatedPrice(range, upper, sole)) }))),
    };
    const rowLabelByHeader: Record<PriceHeader, string> = { rangoTallas: 'Capellada · Suela', capellada: 'Rango de talla · Suela', suela: 'Rango de talla · Capellada' };

    const toggleSort = (header: PriceHeader, column: number) => setSort(current =>
        current?.header === header && current.column === column ? { header, column, direction: current.direction === 'asc' ? 'desc' : 'asc' } : { header, column, direction: 'asc' });
    const section = (field: keyof typeof fields) => <section aria-labelledby={`pricing-${field}`}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 id={`pricing-${field}`} className="text-sm font-medium">{fields[field].title}<RequiredMark /></h3>
            <WorkshopVocabularyManager kind={fields[field].kind} disabled={disabled} />
        </div>
        <PriceAdjustedMultiInput {...fieldProps(field)} materialFactor={field === 'rangoTallas'} />
        <MissingHint show={missing.has(field)}>{MISSING_TEXT[field]}</MissingHint>
        {field === 'rangoTallas' && <p className="mt-2 text-xs text-muted-foreground" data-size-chart-hint>
            Cada rango tiene su bloque en <Link to="/my-size-chart" className="font-medium text-foreground underline underline-offset-4">Tabla de tallas</Link>: si creas un rango nuevo, carga ahí cuánto mide cada número para que los compradores elijan bien.
        </p>}
    </section>;

    return <Card className="product-pricing-block" data-product-pricing>
        <CardHeader>
            <CardTitle>Precios</CardTitle>
        </CardHeader>
        <CardContent>
            <div className="space-y-6">
                <p className="text-sm text-muted-foreground">El costo base y los ajustes son lo que te cuesta cada par. El margen se suma al costo y da el precio sin IVA; con el <Link to="/iva" className="font-medium text-foreground underline underline-offset-4">IVA</Link> ({tax ? `${rateText} %` : 'cargando'}) resulta el precio de venta al público (PVP), que es lo que paga el comprador. Elige al menos un rango de talla, una capellada y una suela en sus pestañas; si falta alguno, usa «Administrar».</p>
                <div className="grid max-w-3xl gap-4 sm:grid-cols-2 sm:items-start" data-tour="pricing-header">
                    <div className="text-sm font-medium">
                        <label htmlFor="product-base-price" className="mb-1 block">Costo base por par<RequiredMark /></label>
                        <ProductBasePriceInput id="product-base-price" value={value} onChange={onChange} disabled={disabled} invalid={missing.has('precioBase')} />
                        <MissingHint show={missing.has('precioBase')}>Escribe un costo base mayor que cero.</MissingHint>
                    </div>
                    <div className="text-sm font-medium">
                        <label htmlFor="product-margin" className="mb-1 block">Margen de ganancia sobre el costo</label>
                        <DecimalCentsInput
                            id="product-margin"
                            value={margin}
                            min="0"
                            step={1}
                            unit="%"
                            disabled={disabled}
                            onChange={cents => form.setValue(marginPath, cents, { shouldDirty: true, shouldValidate: true })}
                            ariaLabel="Margen de ganancia (%)"
                        />
                    </div>
                </div>
                {/* ECOMM-195: los ajustes van en pestañas; arriba quedan solo el precio base y el margen. */}
                <Tabs value={tab} onValueChange={next => setTab(String(next) as PricingTab)} data-tour="pricing-tabs">
                    <TabsList className="h-auto max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto" aria-label="Ajustes de precio">
                        {PRICING_TABS.map(item => <TabsTrigger key={item.value} value={item.value} className="h-8 flex-none gap-1.5">
                            {item.label}
                            {item.value !== 'extras' && missing.has(item.value) && <span className="text-xs font-medium text-destructive">Falta</span>}
                            {item.value === 'extras' && extras.length > 0 && <span className="text-xs text-muted-foreground tabular-nums">{extras.length}</span>}
                        </TabsTrigger>)}
                    </TabsList>
                    {(['rangoTallas', 'capellada', 'suela'] as const).map(field => <TabsContent key={field} value={field} className="mt-4">
                        {section(field)}
                    </TabsContent>)}
                    <TabsContent value="extras" className="mt-4">
                        <section className="space-y-2" aria-labelledby="pricing-extras">
                            <h3 id="pricing-extras" className="text-sm font-medium">Extras u otros ajustes</h3>
                            {extras.length > 0 && <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)_auto] gap-2 text-xs text-muted-foreground" aria-hidden="true"><span>Concepto</span><span className="text-right">Ajuste</span><span className="w-14" /></div>}
                            {extras.map((extra, index) => <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)_auto] items-center gap-2">
                                <input value={extra.nombre} disabled={disabled} aria-label={`Concepto del extra ${index + 1}`} onChange={event => setExtras(extras.map((item, itemIndex) => itemIndex === index ? { ...item, nombre: event.target.value } : item))} placeholder="Ej.: Plantilla de gel" className="h-9 w-full min-w-0 rounded-md border bg-background px-3" />
                                <DecimalCentsInput
                                    value={extra.ajuste}
                                    allowNegative
                                    unit="USD"
                                    disabled={disabled}
                                    onChange={cents => setExtras(extras.map((item, itemIndex) => itemIndex === index ? { ...item, ajuste: cents } : item))}
                                    ariaLabel={`Ajuste de ${extra.nombre || 'extra'}`}
                                />
                                <button type="button" disabled={disabled} onClick={() => setExtras(extras.filter((_, itemIndex) => itemIndex !== index))} className="h-9 w-14 text-sm text-destructive hover:underline">Quitar</button>
                            </div>)}
                            <button type="button" disabled={disabled} onClick={() => setExtras([...extras, { nombre: '', ajuste: 0 }])} className="rounded-md border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Agregar extra</button>
                            {/* ECOMM-187: el total de los extras va debajo de la lista, como su suma. */}
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t pt-2 text-sm" data-extras-total>
                                <span className="text-muted-foreground">Total de extras <span className="text-xs">(se suma una vez a cada precio estimado)</span></span>
                                <strong className="tabular-nums">{money(extraTotal)}</strong>
                            </div>
                        </section>
                    </TabsContent>
                </Tabs>
                <section className="space-y-2">
                    <h3 className="text-sm font-medium">Precios estimados por configuración</h3>
                    <p className="text-xs text-muted-foreground">PVP con IVA {tax ? `${rateText} %` : ''} incluido: lo que paga el comprador. El desglose de cada configuración está en «Vista específica».</p>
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
                            <dl className="grid gap-3 rounded-md border bg-muted/30 px-4 py-3 text-sm sm:grid-cols-4" data-price-breakdown>
                                <div><dt className="text-muted-foreground">Costo{activeRange.factor !== MATERIAL_FULL && <span className="text-xs" data-material-factor-applied> (material al {percentText(activeRange.factor)} %)</span>}</dt><dd className="font-medium tabular-nums">{money(active.cost)}</dd></div>
                                <div><dt className="text-muted-foreground">Precio sin IVA <span className="text-xs">(costo + {new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 }).format(margin / 100)} %)</span></dt><dd className="font-medium tabular-nums">{money(active.net)}</dd></div>
                                <div><dt className="text-muted-foreground">IVA {tax ? `${rateText} %` : ''}</dt><dd className="font-medium tabular-nums">{money(active.tax)}</dd></div>
                                <div><dt className="font-medium">PVP</dt><dd><strong className="text-xl tabular-nums">{money(active.pvp)}</strong></dd></div>
                            </dl>
                        </TabsContent>
                    </Tabs>
                </section>
            </div>
        </CardContent>
    </Card>;
}
