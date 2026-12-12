import { Button } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { routeParams } from '../../../shared/dashboard/routes';
import { colorLabel, colorsOf, optionOf, stockSplit, stockTitle, useShelfLocations, type Variant } from './variant-matrix-model';
import { hexFromColorCode } from '../../product-rules';
import { sizeRangesText, variantOverview, withTones, type OverviewColor } from './variant-overview';

/** Combinaciones con existencias que se muestran antes de «Ver todas». */
const VISIBLE = 6;
const pairs = (count: number) => count === 1 ? '1 par' : `${count} pares`;

function Swatches({ colors }: { colors: OverviewColor[] }) {
    const tones = colors.map(color => hexFromColorCode(color.codigo ?? ''));
    // Sin ningún tono conocido no se dibuja una muestra vacía: queda el nombre.
    if (!tones.some(Boolean)) return null;
    return <span className="inline-flex shrink-0 overflow-hidden rounded-full border" aria-hidden="true">
        {tones.map((tone, index) => <span key={index} className="size-3.5" style={{ backgroundColor: tone ?? 'transparent' }} />)}
    </span>;
}

/** ECOMM-209: «Variantes de producto» en la ficha: las combinaciones creadas y los datos de sus variantes, sin la tabla por tallas. */
export function VariantOverviewView({ variants, tones, children }: { variants: Variant[]; tones: ReadonlyMap<string, string>; children?: ReactNode }) {
    const shelves = useShelfLocations();
    const [all, setAll] = useState(false);
    const overview = variantOverview(variants.map(variant => {
        const split = stockSplit(variant.stockLevels, shelves);
        return {
            id: String(variant.id), sku: variant.sku, color: colorLabel(variant), colors: withTones(colorsOf(variant).map(color => ({ nombre: color?.nombre ?? '', codigo: color?.codigo ?? null })), tones),
            upper: optionOf(variant, 'capellada')?.name ?? 'Sin capellada', sole: optionOf(variant, 'suela')?.name ?? 'Sin suela', size: optionOf(variant, 'size')?.name ?? 'Única',
            price: variant.priceWithTax, sellable: split.sellable, unlocated: split.unlocated, photo: variant.featuredAsset?.preview,
        };
    }));
    const money = new Intl.NumberFormat('es-EC', { style: 'currency', currency: variants[0]?.currencyCode || 'USD' });
    const price = ([from, to]: [number, number]) => from === to ? money.format(from / 100) : `${money.format(from / 100)} a ${money.format(to / 100)}`;
    const combinations = overview.stocked.length + overview.empty.length;
    const shown = all ? overview.stocked : overview.stocked.slice(0, VISIBLE);
    const groups: Array<{ title: string; items: Array<{ name: string; colors?: OverviewColor[]; count: number }> }> = [
        { title: 'Colores', items: overview.colors }, { title: 'Capelladas', items: overview.uppers }, { title: 'Suelas', items: overview.soles },
    ];
    return <div className="space-y-6" data-variant-overview>
        <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
                <p className="text-4xl font-semibold tabular-nums">{overview.variants} <span className="ml-1 text-base font-normal text-muted-foreground">{overview.variants === 1 ? 'variante' : 'variantes'} en {combinations === 1 ? '1 combinación' : `${combinations} combinaciones`}</span></p>
                <p className="mt-1 text-sm">{pairs(overview.sellable)} en percha{overview.unlocated > 0 && <span className="text-amber-700 dark:text-amber-400"> · {overview.unlocated} sin ubicar, que no se venden</span>}{overview.prices && <span className="text-muted-foreground"> · PVP {price(overview.prices)}</span>}</p>
            </div>
            {children}
        </div>
        <section aria-labelledby="variant-choice-title" className="space-y-3">
            <h3 id="variant-choice-title" className="text-sm font-semibold">Lo que elegiste hasta ahora</h3>
            <dl className="divide-y rounded-md border text-sm">
                {groups.map(group => <div key={group.title} className="grid gap-x-4 gap-y-1 px-3 py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
                    <dt className="text-muted-foreground">{group.title} <span className="tabular-nums">({group.items.length})</span></dt>
                    <dd className="flex flex-wrap gap-1.5">{group.items.map(item => <span key={item.name} className="inline-flex min-h-6 items-center gap-1.5 rounded-full border px-2 text-xs" title={`${item.count === 1 ? '1 variante' : `${item.count} variantes`}`}>{item.colors && <Swatches colors={item.colors} />}{item.name}</span>)}</dd>
                </div>)}
                <div className="grid gap-x-4 gap-y-1 px-3 py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)]"><dt className="text-muted-foreground">Tallas <span className="tabular-nums">({overview.sizeCount})</span></dt><dd className="tabular-nums">{overview.sizes}</dd></div>
            </dl>
        </section>
        <section aria-labelledby="variant-stock-title" className="space-y-3">
            <h3 id="variant-stock-title" className="text-sm font-semibold">Combinaciones con pares <span className="font-normal text-muted-foreground">({overview.stocked.length})</span></h3>
            {!overview.stocked.length && <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Ninguna variante tiene pares todavía. Ingresa los primeros en «Gestionar variantes».</p>}
            <ul className="space-y-3">{shown.map(item => <li key={item.key} className="flex gap-3 rounded-md border p-3" data-variant-combination>
                {item.photo && <img src={item.photo} alt="" className="size-14 shrink-0 rounded-md border object-cover" loading="lazy" />}
                <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <p className="min-w-0 text-sm"><span className="inline-flex items-center gap-1.5 font-medium"><Swatches colors={item.colors} />{item.color}</span><span className="text-muted-foreground"> · {item.upper} · {item.sole}</span></p>
                        <p className="text-sm tabular-nums">{price(item.prices)}<span className="text-muted-foreground"> · {pairs(item.sellable + item.unlocated)}</span></p>
                    </div>
                    <ul className="flex flex-wrap gap-1.5" aria-label={`Tallas con pares de ${item.color}, ${item.upper}, ${item.sole}`}>{item.sizes.filter(size => size.sellable + size.unlocated > 0).map(size => <li key={size.id}>
                        <Link to="/product-variants/$id" params={routeParams({ id: size.id })} search={routeParams({ from: 'product' })} title={stockTitle(size.sku, { sellable: size.sellable, unlocated: size.unlocated, total: size.sellable + size.unlocated })}
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2 text-sm tabular-nums hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                            <span className="text-muted-foreground">Talla {size.size}</span><strong>{size.sellable}</strong>{size.unlocated > 0 && <span className="text-xs font-medium text-amber-700 dark:text-amber-400">+{size.unlocated} sin ubicar</span>}
                        </Link></li>)}</ul>
                </div>
            </li>)}</ul>
            {overview.stocked.length > VISIBLE && <Button type="button" variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll(value => !value)}>{all ? 'Ver menos' : `Ver las ${overview.stocked.length} combinaciones con pares`}</Button>}
            {overview.empty.length > 0 && <details className="rounded-md border text-sm" data-variants-without-stock>
                <summary className="min-h-9 cursor-pointer px-3 py-2 font-medium focus-visible:outline-2 focus-visible:outline-ring">{overview.empty.length === 1 ? '1 combinación sin pares' : `${overview.empty.length} combinaciones sin pares`}</summary>
                <ul className="max-h-72 divide-y overflow-y-auto border-t">{overview.empty.map(item => <li key={item.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-3 py-2">
                    <span className="inline-flex items-center gap-1.5"><Swatches colors={item.colors} />{item.color}<span className="text-muted-foreground">· {item.upper} · {item.sole}</span></span>
                    <span className="text-xs text-muted-foreground tabular-nums">Tallas {sizeRangesText(item.sizes.map(size => size.size))} · {price(item.prices)}</span>
                </li>)}</ul>
            </details>}
        </section>
    </div>;
}
