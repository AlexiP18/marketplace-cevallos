import { driver, type DriveStep, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import './guided-tour.css';
import type { Tour, TourStep } from './guided-tour-model';

/**
 * ECOMM-196: motor de los recorridos guiados sobre driver.js (MIT, sin dependencias). Resalta elementos reales de la
 * página, muestra un globo por paso con «Anterior», «Siguiente» y el progreso, y admite pasos interactivos que avanzan
 * cuando la persona pulsa el elemento. Los textos son estáticos (no llevan datos de usuarios).
 */

/** Evento para pedir un recorrido desde cualquier parte del dashboard (la guía de bienvenida, el botón de la barra). */
export const GUIDED_TOUR_EVENT = 'calzarte:start-guided-tour';
export const requestTour = (id: string) => window.dispatchEvent(new CustomEvent(GUIDED_TOUR_EVENT, { detail: { id } }));

const isVisible = (element: Element) => element instanceof HTMLElement && element.getClientRects().length > 0
    && getComputedStyle(element).visibility !== 'hidden';

/** Primer elemento visible del paso; en el menú lateral, el enlace o, si su sección está cerrada, la sección. */
export function resolveTarget(step: TourStep, root: ParentNode = document): Element | undefined {
    for (const selector of step.targets ?? []) {
        const element = Array.from(root.querySelectorAll(selector)).find(isVisible);
        if (element) return element;
    }
    if (!step.nav) return;
    const sidebar = root.querySelector('[data-sidebar="sidebar"]') ?? root;
    const link = Array.from(sidebar.querySelectorAll(`a[href$="${step.nav.href}"]`)).find(isVisible);
    if (link) return link;
    const sections = step.nav.sections.map(name => name.toLowerCase());
    return Array.from(sidebar.querySelectorAll('[data-sidebar="menu-button"]'))
        .find(button => isVisible(button) && sections.includes((button.textContent ?? '').trim().toLowerCase()));
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function driveStep(step: TourStep, index: number): DriveStep {
    const anchored = Boolean(step.targets?.length || step.nav);
    return {
        ...(anchored ? {
            element: (() => resolveTarget(step)) as () => Element,
            // Un elemento que no está (permisos, página sin datos, menú cerrado en el celular) se salta.
            skipMissingElement: true,
            waitForElement: index === 0 ? 6000 : 1500,
        } : {}),
        ...(step.interactive ? { advanceOn: 'click' as const } : {}),
        popover: {
            title: escapeHtml(step.title),
            description: escapeHtml(step.text),
            side: step.side,
            align: 'start',
            ...(step.interactive ? { instruction: escapeHtml(step.interactive.instruction), showButtons: ['previous', 'close'] as const } : {}),
        } as DriveStep['popover'],
    };
}

export type RunTourOptions = {
    /** Ruta actual relativa a la base del dashboard. */
    path: string;
    navigate: (to: string) => Promise<unknown> | void;
    /** `completed`: terminó con «Terminar»; si no, se cerró antes. */
    onEnd?: (completed: boolean) => void;
};

let active: Driver | null = null;

/** Inicia un recorrido; si es de otra página, primero navega a ella. Cierra el recorrido que estuviera abierto. */
export async function runTour(tour: Tour, options: RunTourOptions): Promise<Driver> {
    active?.destroy();
    if (tour.route && !tour.matches?.(options.path)) await options.navigate(tour.route);
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let completed = false;
    const instance = driver({
        steps: tour.steps.map(driveStep),
        animate: !reduced,
        smoothScroll: !reduced,
        scrollIntoView: { block: 'center' },
        allowKeyboardControl: true,
        showProgress: true,
        progressText: '{{current}} de {{total}}',
        nextBtnText: 'Siguiente',
        prevBtnText: 'Anterior',
        doneBtnText: 'Terminar',
        closeBtnLabel: 'Cerrar el recorrido',
        overlayOpacity: 0.55,
        stagePadding: 6,
        stageRadius: 8,
        popoverClass: 'calzarte-tour',
        onPopoverRender: popover => { popover.wrapper.dataset.guidedTour = tour.id; },
        onDoneClick: (_element, _step, { driver: current }) => { completed = true; current.destroy(); },
        onDestroyed: () => {
            if (active === instance) active = null;
            options.onEnd?.(completed);
        },
    });
    active = instance;
    instance.drive();
    return instance;
}
