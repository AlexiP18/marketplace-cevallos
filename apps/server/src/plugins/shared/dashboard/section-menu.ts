import type { ComponentType } from 'react';

export interface SectionMenuItem {
    id: string;
    title: string;
    url: string;
    icon?: ComponentType;
    requiresPermission?: string | string[];
}

type NavConfig = { sections: Array<{ id: string; items?: Array<{ id: string }> }> };

/**
 * Agrega ítems a una sección del menú que define otro plugin (ECOMM-234). Un `navMenuItem` en la ruta se descarta si
 * la extensión se registra antes que la sección, y las extensiones se registran en orden alfabético: `coupons`,
 * `footwear-catalog` y `media` van antes que `multivendor`. Los modificadores de `navSections` se aplican cuando ya
 * existen todas. Un ítem que ya está no se repite.
 */
export function addSectionMenuItems(sectionId: string, items: SectionMenuItem[]) {
    return <T extends NavConfig>(config: T): T => ({
        ...config,
        sections: config.sections.map(section => {
            if (section.id !== sectionId || !section.items) return section;
            const missing = items.filter(item => !section.items!.some(existing => existing.id === item.id));
            return missing.length ? { ...section, items: [...section.items, ...missing] } : section;
        }),
    });
}
