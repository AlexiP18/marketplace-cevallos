import type {ReactNode} from 'react';
import {cn} from '@/lib/utils';
import {Link} from '@/platform/i18n/navigation';

export interface HoverFeature {
    title: string;
    description: string;
    icon: ReactNode;
    href: string;
}

/**
 * Bloque de tres accesos con efecto al pasar el cursor (ECOMM-213, de «Features Section With Hover Effects» de
 * 21st.dev): el fondo se tiñe, la barra crece y el título se corre. El mismo efecto responde al foco del teclado.
 */
export function HoverFeatures({features, className}: {features: HoverFeature[]; className?: string}) {
    return (
        <ul className={cn('grid grid-cols-1 sm:grid-cols-3', className)}>
            {features.map((feature, index) => (
                <li key={feature.href} className={cn('border-border', index > 0 && 'border-t sm:border-t-0 sm:border-l')}>
                    <Link href={feature.href} className="group/feature relative flex h-full flex-col py-8 no-underline hover:no-underline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary sm:py-10">
                        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-accent to-transparent opacity-0 transition-opacity duration-200 group-hover/feature:opacity-100 group-focus-visible/feature:opacity-100"/>
                        <span aria-hidden="true" className="relative mb-4 px-6 text-primary lg:px-10 [&_svg]:size-6">{feature.icon}</span>
                        <div className="relative mb-2 px-6 lg:px-10">
                            <span aria-hidden="true" className="absolute inset-y-0 left-0 my-auto h-6 w-1 rounded-r-full bg-input transition-all duration-200 group-hover/feature:h-8 group-hover/feature:bg-primary group-focus-visible/feature:h-8 group-focus-visible/feature:bg-primary"/>
                            <h2 className="inline-block text-lg font-bold text-foreground transition-transform duration-200 group-hover/feature:translate-x-2 group-focus-visible/feature:translate-x-2 motion-reduce:transition-none">{feature.title}</h2>
                        </div>
                        <p className="relative max-w-xs px-6 text-sm leading-relaxed text-muted-foreground lg:px-10">{feature.description}</p>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
