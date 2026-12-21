import {Baby, Backpack, Footprints, Mars, Venus, type LucideIcon} from 'lucide-react';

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
