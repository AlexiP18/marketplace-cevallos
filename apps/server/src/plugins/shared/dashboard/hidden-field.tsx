import { useEffect, useRef } from 'react';

/**
 * Oculta la celda de un campo personalizado. ECOMM-185: si el campo va envuelto en su propia celda de la grilla, se
 * oculta la celda entera; ocultar solo el campo dejaba filas vacías con su separación (un hueco grande en el bloque).
 * ECOMM-187: se comparte para que cada plugin oculte los campos que pinta en un bloque propio.
 */
export function hideFieldCell(element: HTMLElement | null | undefined): () => void {
    const field = element?.closest('[data-slot="field"]') as HTMLElement | null;
    if (!field) return () => undefined;
    const wrapper = field.parentElement;
    const target = wrapper && wrapper.children.length === 1 && getComputedStyle(wrapper).display !== 'grid' ? wrapper : field;
    const display = target.style.display;
    target.style.display = 'none';
    // ECOMM-187: si ya no queda ningún campo visible en la tarjeta («Campos personalizados»), se oculta la tarjeta.
    const card = target.closest('[data-slot="card"]') as HTMLElement | null;
    const timer = setTimeout(() => {
        if (!card) return;
        const fields = [...card.querySelectorAll<HTMLElement>('[data-slot="field"]')];
        if (fields.every(item => item.closest('[style*="display: none"]'))) card.dataset.allFieldsHidden = 'true';
    });
    return () => {
        clearTimeout(timer);
        target.style.display = display;
        if (card) delete card.dataset.allFieldsHidden;
    };
}

/** Componente de un campo personalizado que se pinta en otro bloque de la ficha: oculta su celda en «Campos personalizados». */
export function HiddenDashboardField() {
    const field = useRef<HTMLSpanElement>(null);
    useEffect(() => hideFieldCell(field.current), []);
    return <span ref={field} className="hidden-dashboard-field" />;
}
