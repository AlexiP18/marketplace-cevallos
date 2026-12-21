'use client';

import type {ComponentProps, ReactNode} from 'react';
import {CircleCheck, Loader2} from 'lucide-react';
import {FormControl, FormItem, FormLabel, FormMessage} from '@/components/ui/form';
import {cn} from '@/lib/utils';

/**
 * Etiqueta de la caja de las páginas de acceso (ECOMM-245): título, celdas separadas por líneas, un botón a todo el ancho y
 * enlaces al pie. Es papel: en modo oscuro sigue siendo claro, por eso fija sus propios colores en `globals.css`.
 */
export function BoxLabel({title, children, ...props}: {title: string; children: ReactNode} & ComponentProps<'div'>) {
    return <div className="box-label" {...props}>
        <h1 className="box-title" data-long={title.length > 12 || undefined}>{title}</h1>
        {children}
    </div>;
}

/** Celda con texto: una explicación, la confirmación de un cambio o, con `role="alert"`, un error. */
export function BoxNote({className, ...props}: ComponentProps<'p'>) {
    return <p className={cn('box-note', className)} {...props}/>;
}

export function BoxDone({children, ...props}: ComponentProps<'p'>) {
    return <p role="status" className="box-note box-done" {...props}><CircleCheck className="size-5 shrink-0" aria-hidden="true"/><span>{children}</span></p>;
}

/** Celda de un campo dentro de `FormField`: toda la celda es el campo, así que se puede tocar en cualquier parte. */
export function BoxField({label, children}: {label: string; children: ReactNode}) {
    return <FormItem className="box-field">
        <FormLabel className="box-field-name">{label}</FormLabel>
        <FormControl>{children}</FormControl>
        <FormMessage className="box-field-error"/>
    </FormItem>;
}

/** Cargar no es deshabilitar: el botón conserva su color y avisa que está trabajando. */
export function BoxSubmit({pending, pendingLabel, children}: {pending: boolean; pendingLabel: string; children: ReactNode}) {
    return <button type="submit" className="box-submit" aria-busy={pending || undefined}>
        {pending ? pendingLabel : children}
        {pending && <Loader2 className="size-5 animate-spin" aria-hidden="true"/>}
    </button>;
}

/** Reserva las celdas de correo, contraseña, botón y enlaces mientras se lee la dirección de la página. */
export function BoxLabelSkeleton() {
    return <div className="box-label-skeleton" aria-hidden="true"/>;
}

export function BoxLinks({children}: {children: ReactNode}) {
    return <div className="box-links">{children}</div>;
}
