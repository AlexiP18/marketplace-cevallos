/**
 * ECOMM-196: modelo de los recorridos guiados del dashboard, sin dependencias del navegador ni de driver.js (se prueba
 * en Node). Un recorrido es una lista de pasos anclados a elementos reales de la página por selectores CSS; los
 * elementos se marcan con `data-tour="…"` para que un cambio de estilos no rompa el recorrido.
 */

export type TourSide = 'top' | 'right' | 'bottom' | 'left';

export type TourStep = {
    /** Selectores del elemento, en orden de preferencia; se usa el primero visible. Sin selectores, el paso va centrado. */
    targets?: readonly string[];
    /** Enlaces del menú lateral: si el enlace no está a la vista (sección cerrada), se resalta la sección. */
    nav?: { href: string; sections: readonly string[] };
    title: string;
    text: string;
    side?: TourSide;
    /**
     * Paso interactivo: el recorrido avanza cuando la persona pulsa el elemento resaltado. `instruction` dice qué
     * pulsar; los botones «Siguiente» se ocultan.
     */
    interactive?: { instruction: string };
    /** Si el elemento no existe (permisos, página vacía), el paso se salta en lugar de mostrarse centrado. */
    optional?: boolean;
};

export type Tour = {
    id: string;
    title: string;
    /** Página a la que lleva el recorrido si se inicia desde otra. Sin ruta, sirve en cualquier página. */
    route?: string;
    /** Páginas donde el recorrido se puede hacer sin navegar. */
    matches?: (path: string) => boolean;
    steps: readonly TourStep[];
};

/** Estado de los recorridos de una persona en este navegador. */
export type TourProgress = { done: string[]; dismissed: string[] };

export const EMPTY_PROGRESS: TourProgress = { done: [], dismissed: [] };
export const tourProgressKey = (userId: string) => `calzarte:guided-tours:${userId}`;

export function parseProgress(raw: string | null | undefined): TourProgress {
    try {
        const value = JSON.parse(raw ?? '') as Partial<TourProgress>;
        const list = (items: unknown) => Array.isArray(items) ? items.filter((item): item is string => typeof item === 'string') : [];
        return { done: list(value?.done), dismissed: list(value?.dismissed) };
    } catch {
        return { ...EMPTY_PROGRESS };
    }
}

/** Registra cómo terminó un recorrido: completo, o cerrado antes de terminar (ya no se vuelve a ofrecer solo). */
export function recordTourEnd(progress: TourProgress, tourId: string, completed: boolean): TourProgress {
    const add = (list: string[]) => list.includes(tourId) ? list : [...list, tourId];
    return completed
        ? { done: add(progress.done), dismissed: progress.dismissed.filter(id => id !== tourId) }
        : { done: progress.done, dismissed: add(progress.dismissed) };
}

/** Recorrido de la página actual, si hay uno. */
export function tourForPath(tours: readonly Tour[], path: string): Tour | undefined {
    return tours.find(tour => tour.matches?.(path));
}

/** Recorrido que se ofrece al entrar a una página: el de esa página, si la persona aún no lo hizo ni lo descartó. */
export function tourToOffer(tours: readonly Tour[], path: string, progress: TourProgress): Tour | undefined {
    const tour = tourForPath(tours, path);
    if (!tour || progress.done.includes(tour.id) || progress.dismissed.includes(tour.id)) return;
    return tour;
}

/** Ruta del dashboard sin su base (`/dashboard/products` → `/products`). */
export function relativePath(pathname: string, basepath: string) {
    const base = basepath === '/' ? '' : basepath.replace(/\/$/, '');
    return base && (pathname === base || pathname.startsWith(`${base}/`)) ? pathname.slice(base.length) || '/' : pathname;
}

/** Errores de definición: ids repetidos, pasos sin texto o pasos interactivos sin elemento. Vacío si todo está bien. */
export function tourDefinitionErrors(tours: readonly Tour[]): string[] {
    const errors: string[] = [];
    const ids = new Set<string>();
    for (const tour of tours) {
        if (ids.has(tour.id)) errors.push(`${tour.id}: id repetido`);
        ids.add(tour.id);
        if (!tour.steps.length) errors.push(`${tour.id}: sin pasos`);
        tour.steps.forEach((step, index) => {
            if (!step.title.trim() || !step.text.trim()) errors.push(`${tour.id}#${index + 1}: falta título o texto`);
            if (step.interactive && !step.targets?.length && !step.nav) errors.push(`${tour.id}#${index + 1}: paso interactivo sin elemento`);
            if (step.interactive && index === tour.steps.length - 1) errors.push(`${tour.id}#${index + 1}: el último paso no puede esperar un clic`);
        });
    }
    return errors;
}
