import {Baby, Backpack, Footprints, Mars, Venus, type LucideIcon} from 'lucide-react';
import {categoryKey, type CategoryKey} from './collection-facts';

/** Ícono de cada categoría de la navegación (ECOMM-81), por su slug; las demás usan una huella. Decorativo. */
const COLLECTION_ICONS: Readonly<Record<string, LucideIcon>> = {
    'calzado-hombre': Mars,
    'calzado-mujer': Venus,
    'calzado-ninos': Backpack,
    'calzado-infantil': Baby,
};

export function collectionIcon(slug: string): LucideIcon {
    return COLLECTION_ICONS[slug] ?? Footprints;
}

export function CollectionIcon({slug, className = 'size-4 shrink-0'}: {slug: string; className?: string}) {
    const Icon = collectionIcon(slug);
    return <Icon className={className} aria-hidden="true"/>;
}

/**
 * Identidad de cada categoría en su encabezado (ECOMM-88): ícono y color de acento. Las subcategorías
 * (`hombre-botas`) usan la de su categoría. Los colores admiten texto e íconos blancos encima.
 */
const CATEGORY_THEMES: Readonly<Record<CategoryKey, {icon: LucideIcon; accent: string}>> = {
    men: {icon: Mars, accent: '#A04018'},
    women: {icon: Venus, accent: '#B03A66'},
    kids: {icon: Backpack, accent: '#2563A8'},
    baby: {icon: Baby, accent: '#22735A'},
};

export function collectionTheme(slug: string): {icon: LucideIcon; accent: string} {
    const key = categoryKey(slug);
    return key ? CATEGORY_THEMES[key] : {icon: Footprints, accent: '#A04018'};
}
