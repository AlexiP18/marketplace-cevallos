import type {CSSProperties, ReactNode} from 'react';
import type {LucideIcon} from 'lucide-react';

export interface PageHeroStat {
    label: string;
    value: ReactNode;
}

interface PageHeroProps {
    id: string;
    eyebrow: string;
    title: string;
    description?: string | null;
    icon?: LucideIcon;
    /** Color de acento (hex): brillo del fondo e insignia del ícono. */
    accent?: string;
    stats?: PageHeroStat[];
    /** Contenido bajo las cifras: accesos a subcategorías, beneficios o llamadas a la acción. */
    children?: ReactNode;
    /** Columna derecha en escritorio (fotos, logos); debajo del texto en móvil. */
    aside?: ReactNode;
}

/**
 * Encabezado destacado de las páginas de listado (ECOMM-88): banda azul noche con una costura decorativa, el acento
 * de la sección, cifras en una lista de definiciones y una columna visual. Es el único `h1` de la página. No lleva
 * texto propio: los textos llegan traducidos desde cada funcionalidad. ECOMM-244: esquinas de 2 rem, como la galería que
 * se expande de su columna visual.
 */
export function PageHero({id, eyebrow, title, description, icon: Icon, accent, stats = [], children, aside}: PageHeroProps) {
    return <section aria-labelledby={id} className="page-hero relative isolate mb-8 overflow-hidden rounded-[2rem]"
                    style={accent ? {'--hero-accent': accent} as CSSProperties : undefined}>
        <div className={`relative grid gap-8 p-6 sm:p-8 lg:items-center lg:p-10 ${aside ? 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]' : ''}`}>
            <div className="min-w-0">
                <p className="page-hero-eyebrow">{eyebrow}</p>
                <div className="mt-3 flex items-center gap-4">
                    {Icon && <span className="page-hero-badge" aria-hidden="true"><Icon className="size-7"/></span>}
                    <h1 id={id} className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">{title}</h1>
                </div>
                {description && <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80">{description}</p>}
                {stats.length > 0 && <dl className="mt-6 grid max-w-xl auto-cols-fr grid-flow-col divide-x divide-white/15 rounded-xl border border-white/15 bg-white/5">
                    {stats.map(stat => <div key={stat.label} className="flex min-w-0 flex-col-reverse px-3 py-3 sm:px-4">
                        <dt className="mt-1 text-xs text-white/65">{stat.label}</dt>
                        <dd className="truncate text-lg font-semibold tabular-nums text-white sm:text-xl">{stat.value}</dd>
                    </div>)}
                </dl>}
                {children && <div className="mt-6">{children}</div>}
            </div>
            {aside && <div className="min-w-0">{aside}</div>}
        </div>
    </section>;
}
