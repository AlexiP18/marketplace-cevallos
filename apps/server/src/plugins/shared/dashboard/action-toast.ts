import { toast } from '@vendure/dashboard';
import { type ReactNode, useEffect } from 'react';

/**
 * ECOMM-148: el resultado de una acción del dashboard (guardado, error, aprobado…) se muestra como mensaje flotante en la
 * esquina superior derecha, que se cierra solo. Los errores de carga y las validaciones de cada campo siguen en la página.
 */
export type ToastKind = 'success' | 'error' | 'auto';

/** Para los mensajes que antes compartían un solo texto: los que piden corregir algo o informan una falla son errores. */
const ERROR_START = /^(✗|no se pud|no pudimos|no es posible|no están|no hay|error|revisa|escribe|elige|selecciona|indica|falta|ya existe|las reglas|la combinación|colores inválidos|debe|el peso|cada|solo )/i;
export const isErrorText = (text: string) => ERROR_START.test(text.trim());

export const ACTION_TOAST_MS = { success: 5000, error: 8000 } as const;

/** `id`: el aviso nuevo reemplaza al anterior con el mismo id en lugar de apilarse (ECOMM-216, lecturas seguidas). */
export function showActionToast(text: string, kind: ToastKind = 'auto', description?: ReactNode, id?: string) {
    const clean = text.trim().replace(/^[✓✗]\s*/, '');
    if (!clean) return;
    const error = kind === 'error' || (kind === 'auto' && isErrorText(text));
    const style = toneStyle(error ? '--destructive' : '--success');
    (error ? toast.error : toast.success)(clean, { description, duration: error ? ACTION_TOAST_MS.error : ACTION_TOAST_MS.success, ...(id && { id }), ...(style && { style }) });
}

/**
 * El contenedor de avisos de Vendure no sigue el tema elegido: en oscuro queda claro y la ficha del producto no se lee.
 * ECOMM-242: en claro, los colores por tipo de sonner dejan el texto en 4,35:1 (error) y 4,3:1 (éxito), bajo el 4,5:1
 * de WCAG; el texto se oscurece mezclando su tono con el color del texto.
 */
function toneStyle(tone: '--success' | '--destructive') {
    if (typeof document === 'undefined') return undefined;
    if (!document.documentElement.classList.contains('dark')) return { color: `color-mix(in oklab, var(${tone}) 70%, var(--foreground))` };
    return { background: `color-mix(in oklab, var(${tone}) 12%, var(--popover))`, color: `var(${tone})`, borderColor: `var(${tone})` };
}

/**
 * Muestra `message` como mensaje flotante y lo limpia con `clear`, así el mismo texto vuelve a avisarse en la siguiente
 * acción. Las pantallas deben pasar explícitamente `'success'` o `'error'` en `kind` en lugar de depender de `'auto'`.
 */
export function useActionToast(message: string, clear: (value: string) => void, kind: ToastKind = 'auto') {
    useEffect(() => {
        if (!message) return;
        showActionToast(message, kind);
        clear('');
        // `kind` acompaña al mensaje del mismo render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [message]);
}
