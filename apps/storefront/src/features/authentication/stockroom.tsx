import type {ReactNode} from 'react';
import {getShelfModels, type ShelfModel} from '@/features/products/shoe-shelf';
import {ShoePhoto} from '@/features/products/shoe-photo';
import {getProductWorkshops} from '@/features/seller/workshops/data';

const BOXES = 8;
const PAPERS = ['men', 'baby', 'kids', 'women', 'women', 'kids', 'kraft', 'men'] as const;

/**
 * Bodega de cajas de las páginas de acceso (ECOMM-245). La caja del frente lleva el formulario en su etiqueta; las demás,
 * modelos publicados con su taller. Son decorativas: no reciben el foco ni se leen, y en el celular solo quedan dos.
 */
export async function Stockroom({locale, children}: {locale: string; children: ReactNode}) {
    const models = await getShelfModels(locale);
    const workshops = await getProductWorkshops(models.map(model => model.id));
    const shelf = spread(models, model => workshops[model.id]?.workshopSlug ?? '').slice(0, BOXES);

    return <div className="stockroom">
        <section className="shoebox stockroom-front">{children}</section>
        {PAPERS.map((paper, index) => <Box key={index} paper={paper} model={shelf[index]} workshop={workshops[shelf[index]?.id]?.workshopName}/>)}
    </div>;
}

function Box({paper, model, workshop}: {paper: string; model?: ShelfModel; workshop?: string}) {
    return <div className="shoebox" data-paper={paper} aria-hidden="true">
        {model && <div className="shoebox-label">
            <span className="shoebox-shoe"><ShoePhoto photo={model.photo} sizes="120px" lazy/></span>
            <span className="shoebox-text"><b>{model.name}</b>{workshop && <span>{workshop}</span>}</span>
        </div>}
    </div>;
}

/** Reordena para que se vean talleres distintos antes de repetir alguno. */
function spread<T>(items: readonly T[], group: (item: T) => string): T[] {
    const turns = new Map<string, number>();
    return items.map(item => {
        const turn = turns.get(group(item)) ?? 0;
        turns.set(group(item), turn + 1);
        return {item, turn};
    }).sort((a, b) => a.turn - b.turn).map(({item}) => item);
}
