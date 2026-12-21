import {Fragment, type CSSProperties, type ReactNode} from 'react';
import {Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator} from '@/components/ui/breadcrumb';
import {ScrollToCurrent} from '@/components/ui/scroll-to-current';
import {Link} from '@/platform/i18n/navigation';
import {ShoePhoto} from '@/features/products/shoe-photo';
import type {ShoePhotoData} from '@/features/products/shoe-photos';
import {sideBearing, titleLines} from './rack';

/** Color del papel de la franja: uno por categoría, uno para el catálogo y el kraft de los talleres. */
export type Paper = 'men' | 'women' | 'kids' | 'baby' | 'catalog' | 'kraft';

/** Miga de pan sobre el papel: los pasos anteriores enlazan y el último es la página actual. */
export function BandTrail({steps, current}: {steps: ReadonlyArray<{label: string; href: string}>; current: string}) {
    return <Breadcrumb>
        <BreadcrumbList className="gap-x-2 gap-y-0 sm:gap-x-2.5">
            {steps.map(step => <Fragment key={step.href}>
                <BreadcrumbItem><BreadcrumbLink render={<Link href={step.href}/>} className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">{step.label}</BreadcrumbLink></BreadcrumbItem>
                <BreadcrumbSeparator>/</BreadcrumbSeparator>
            </Fragment>)}
            <BreadcrumbItem><BreadcrumbPage>{current}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
    </Breadcrumb>;
}

/** Título de la franja. En escritorio puede ir en dos líneas; su tamaño depende de la línea más larga. */
export function BandTitle({id, children, className}: {id: string; children: string; className?: string}) {
    const lines = titleLines(children);
    const size = {'--chars': children.length, '--line-chars': Math.max(...lines.map(line => line.length))} as CSSProperties;
    return <h1 id={id} className={`band-title ${className ?? ''}`} style={size}>
        {lines.map((line, index) => <span key={line} style={{'--bearing': `-${sideBearing(line)}em`} as CSSProperties}>{index > 0 && ' '}{line}</span>)}
    </h1>;
}

export interface RackBandItem {href: string; label: string; detail: string; photo: ShoePhotoData | null; current?: boolean}

/**
 * Encabezado de una categoría o del catálogo (ECOMM-245): una percha. El título y un zapato real por estilo se apoyan
 * en la misma línea; cada zapato, con su nombre y su cantidad, lleva a su página. `children` es la oración que los
 * acompaña. En el celular los zapatos van debajo del título, en una fila que se desplaza de lado.
 */
export function RackBand({id, paper, trail, title, navLabel, items, children}: {
    id: string; paper: Paper; trail: ReactNode; title: string; navLabel: string; items: readonly RackBandItem[]; children: ReactNode;
}) {
    return <section aria-labelledby={id} className="paper-band" data-paper={paper}>
        <div className="container mx-auto px-4 pb-6 pt-4 lg:pb-8 lg:pt-5">
            {trail}
            <div className="rack" data-count={Math.min(items.length, 6)}>
                <BandTitle id={id} className="rack-title">{title}</BandTitle>
                <div className="rack-copy">{children}</div>
                <div className="rack-line" aria-hidden="true"/>
                {items.length > 0 && <nav aria-label={navLabel} className="rack-nav">
                    <ScrollToCurrent className="rack-list" role="list">
                        {items.map(item => <li key={item.href}>
                            <Link href={item.href} className="rack-item" aria-current={item.current ? 'page' : undefined}>
                                <span className="rack-shoe"><ShoePhoto photo={item.photo} sizes="(min-width: 1024px) 420px, 260px"/></span>
                                <span className="rack-label"><span className="rack-name">{item.label}</span><span className="rack-detail">{item.detail}</span></span>
                            </Link>
                        </li>)}
                    </ScrollToCurrent>
                </nav>}
            </div>
        </div>
    </section>;
}

/** Lugar de la percha mientras carga: la misma altura, para que los productos no salten. */
export function RackBandSkeleton() {
    return <div className="paper-band rack-skeleton" aria-hidden="true"/>;
}
