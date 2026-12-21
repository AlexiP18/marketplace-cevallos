'use client';

import {useLayoutEffect, type RefObject} from 'react';
import type {FieldValues, Path, PathValue, UseFormReturn} from 'react-hook-form';

/**
 * Conserva lo que la persona escribió, o completó el gestor de contraseñas, antes de que la página terminara de cargar
 * (ECOMM-245). react-hook-form empieza con los campos vacíos y, al tomar el control, los borraría. `format` da el formato
 * que un campo aplica al escribir.
 */
export function useKeepTypedValues<T extends FieldValues>(form: UseFormReturn<T>, formRef: RefObject<HTMLFormElement | null>, format: Partial<Record<Path<T>, (value: string) => string>> = {}) {
    useLayoutEffect(() => {
        const values = form.getValues();
        for (const field of Array.from(formRef.current?.elements ?? [])) {
            if (!(field instanceof HTMLInputElement) || !field.value || !(field.name in values)) continue;
            const name = field.name as Path<T>;
            const value = format[name]?.(field.value) ?? field.value;
            if (value !== values[name]) form.setValue(name, value as PathValue<T, Path<T>>, {shouldDirty: true});
        }
    // Solo al montar: después, react-hook-form sigue cada tecla.
    }, []);
}
