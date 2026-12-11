import { Link } from '@tanstack/react-router';
import { routeParams } from '../../../shared/dashboard/routes';
import {
    colorCodeLabel,
    colorLabel,
    optionOf,
    priceLabel,
    stockSplit,
    stockTitle,
    useShelfLocations,
    variantRowKey,
    type StockSplit,
    type Variant,
} from './variant-matrix-model';

export function StockCell({ split }: { split: StockSplit }) {
    return (
        <span className="inline-flex flex-col items-center leading-tight">
            <span>{split.sellable}</span>
            {split.unlocated > 0 && <span className="whitespace-nowrap text-[10px] font-medium text-amber-700 dark:text-amber-400">+{split.unlocated} sin ubicar</span>}
        </span>
    );
}

export function VariantMatrixTable({ variants, showProduct = false }: { variants: Variant[]; showProduct?: boolean }) {
    const shelves = useShelfLocations();
    const sizes = [...new Set(variants.map(variant => optionOf(variant, 'size')?.name ?? 'Única'))]
        .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    const groups = new Map<string, Variant[]>();
    for (const variant of variants) {
        const key = variantRowKey(variant);
        groups.set(key, [...(groups.get(key) ?? []), variant]);
    }
    const rows = [...groups.values()].sort((a, b) => {
        const productOrder = a[0].product.name.localeCompare(b[0].product.name, 'es');
        return productOrder || colorLabel(a[0]).localeCompare(colorLabel(b[0]), 'es');
    });

    return (
        <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[1050px] border-collapse text-sm">
                <caption className="sr-only">Matriz de variantes y existencias por color y talla</caption>
                <thead className="bg-muted/30">
                    <tr className="border-b text-left">
                        {showProduct && <th scope="col" className="min-w-56 px-3 py-3 font-medium">Producto</th>}
                        <th scope="col" className="min-w-36 px-3 py-3 font-medium">Color(es)</th>
                        <th scope="col" className="min-w-28 px-3 py-3 font-medium">Capellada</th>
                        <th scope="col" className="min-w-24 px-3 py-3 font-medium">Suela</th>
                        <th scope="col" className="w-24 px-3 py-3 font-medium">Foto</th>
                        <th scope="col" className="min-w-28 px-3 py-3 font-medium">Código</th>
                        <th scope="col" className="min-w-32 px-3 py-3 font-medium">Códigos de color</th>
                        <th scope="col" className="min-w-28 px-3 py-3 font-medium">Precio</th>
                        {sizes.map(size => <th scope="col" key={size} className="min-w-16 px-3 py-3 text-center font-medium">{size}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(colorVariants => {
                        const first = colorVariants[0];
                        const color = colorLabel(first);
                        const code = first.customFields?.codigo || first.product.customFields?.codigo || '-';
                        const colorCode = colorCodeLabel(first);
                        const photo = colorVariants.find(variant => variant.featuredAsset)?.featuredAsset;

                        return (
                            <tr key={variantRowKey(first)} className="border-b last:border-b-0 hover:bg-muted/20">
                                {showProduct && (
                                    <td className="px-3 py-3">
                                        <Link to="/products/$id" params={routeParams({ id: String(first.product.id) })} className="font-medium hover:underline">
                                            {first.product.name}
                                        </Link>
                                    </td>
                                )}
                                <th scope="row" className="px-3 py-3 text-left font-normal">{color}</th>
                                <td className="px-3 py-3">{optionOf(first, 'capellada')?.name ?? '-'}</td>
                                <td className="px-3 py-3">{optionOf(first, 'suela')?.name ?? '-'}</td>
                                <td className="px-3 py-2">
                                    {photo ? <img src={photo.preview} alt={`${first.product.name} ${color}`} className="h-11 w-11 rounded-md border object-cover" /> :
                                        <span className="text-muted-foreground">-</span>}
                                </td>
                                <td className="px-3 py-3 font-mono text-xs">{code}</td>
                                <td className="px-3 py-3 font-mono text-xs">{colorCode}</td>
                                <td className="px-3 py-3 whitespace-nowrap">{priceLabel(colorVariants)}</td>
                                {sizes.map(size => {
                                    const variant = colorVariants.find(item => (optionOf(item, 'size')?.name ?? 'Única') === size);
                                    const split = variant ? stockSplit(variant.stockLevels, shelves) : null;
                                    return (
                                        <td key={size} className="px-2 py-2 text-center">
                                            {variant ? (
                                                <Link
                                                    to="/product-variants/$id"
                                                    params={routeParams({ id: String(variant.id) })}
                                                    search={routeParams({ from: 'product' })}
                                                    title={stockTitle(variant.sku, split!)}
                                                    className={`inline-flex min-h-9 min-w-11 items-center justify-center rounded-md px-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary ${split!.sellable === 0 ? 'bg-muted/70 text-destructive' : ''}`}
                                                >
                                                    <StockCell split={split!} />
                                                </Link>
                                            ) : <span className="text-muted-foreground">-</span>}
                                        </td>
                                    );
                                })}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
