import { Button } from '@vendure/dashboard';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

export type TemplateSummary = { id: string; name: string; widthMm: number; heightMm: number };

/**
 * Plantillas guardadas en una sola fila con desplazamiento horizontal (ECOMM-77). Va arriba del lienzo y de las
 * propiedades. La plantilla abierta queda resaltada y visible; los botones avanzan o retroceden una página de la fila.
 */
export function TemplateStrip<T extends TemplateSummary>({ templates, selectedId, loading, failed, onOpen, onNew }: {
    templates: T[];
    selectedId: string;
    loading: boolean;
    failed: boolean;
    onOpen: (template: T) => void;
    onNew: () => void;
}) {
    const rail = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ start: true, end: true });
    const update = useCallback(() => {
        const element = rail.current;
        if (!element) return;
        setEdges({ start: element.scrollLeft <= 1, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1 });
    }, []);
    useEffect(() => {
        update();
        const element = rail.current;
        if (!element || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(update);
        observer.observe(element);
        return () => observer.disconnect();
    }, [templates.length, update]);
    useEffect(() => {
        rail.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }, [selectedId]);
    const page = (direction: 1 | -1) => rail.current?.scrollBy({ left: direction * rail.current.clientWidth * 0.8, behavior: 'smooth' });

    return <section aria-labelledby="label-templates-title" className="min-w-0 rounded-md border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="label-templates-title" className="font-medium">Plantillas{templates.length > 0 && <span className="ml-2 text-sm font-normal text-muted-foreground">{templates.length}</span>}</h2>
            <div className="flex items-center gap-2">
                <Button type="button" size="icon" variant="outline" aria-label="Plantillas anteriores" disabled={edges.start} onClick={() => page(-1)}><ChevronLeft className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="outline" aria-label="Plantillas siguientes" disabled={edges.end} onClick={() => page(1)}><ChevronRight className="h-4 w-4" /></Button>
                <Button type="button" size="sm" variant="outline" onClick={onNew}><Plus className="mr-1 h-4 w-4" aria-hidden="true" />Nueva</Button>
            </div>
        </div>
        {loading && <p className="mt-3 text-sm">Cargando…</p>}
        {failed && <p className="mt-3 text-sm text-destructive">No se pudieron cargar las plantillas.</p>}
        {!loading && !failed && !templates.length && <p className="mt-3 text-sm text-muted-foreground">Aún no hay plantillas guardadas. Diseña una y pulsa «Guardar plantilla».</p>}
        {templates.length > 0 && <div ref={rail} onScroll={update} role="list" aria-label="Plantillas guardadas"
            className="mt-3 flex gap-2 overflow-x-auto pb-2" style={{ scrollSnapType: 'x mandatory', scrollbarWidth: 'thin' }}>
            {templates.map(template => {
                const current = template.id === selectedId;
                return <div role="listitem" key={template.id} className="shrink-0" style={{ width: '13rem', scrollSnapAlign: 'start' }}>
                    <button type="button" aria-current={current ? 'true' : undefined} onClick={() => onOpen(template)}
                        className={`block h-full w-full rounded-md border p-2 text-left text-sm transition-colors hover:border-primary ${current ? 'border-primary bg-muted ring-1 ring-primary' : ''}`}>
                        <span className="block truncate font-medium" title={template.name}>{template.name}</span>
                        <span className="text-xs text-muted-foreground">{template.widthMm} × {template.heightMm} unidades</span>
                    </button>
                </div>;
            })}
        </div>}
    </section>;
}
