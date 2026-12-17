import { useSyncExternalStore } from 'react';

/** ECOMM-237: los gráficos animan 400 ms como máximo y no animan con «reducir movimiento». */
export const CHART_ANIMATION_MS = 400;

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
    if (typeof window.matchMedia !== 'function') return () => undefined;
    const media = window.matchMedia(QUERY);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
}

function reduced() {
    return typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

/** Propiedades de animación de recharts según la preferencia de movimiento del sistema. */
export function useChartMotion() {
    const reduce = useSyncExternalStore(subscribe, reduced, () => true);
    return { isAnimationActive: !reduce, animationDuration: CHART_ANIMATION_MS, animationEasing: 'ease-out' as const };
}
