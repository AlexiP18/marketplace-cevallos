import { Eye, EyeOff } from 'lucide-react';
import { useState, type InputHTMLAttributes } from 'react';

/**
 * ECOMM-154: campo de contraseña con su propio botón de ver u ocultar, en lugar de una casilla para todos. El botón
 * no envía el formulario, anuncia su estado (`aria-pressed`) y mide 32 px para tocarlo bien.
 */
export function PasswordField({ className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
    const [visible, setVisible] = useState(false);
    return <span className="relative mt-1 block">
        <input {...props} type={visible ? 'text' : 'password'}
            className={`h-9 w-full rounded-md border bg-background px-3 pr-11 font-normal aria-[invalid=true]:border-destructive ${className}`} />
        <button type="button" onClick={() => setVisible(value => !value)} aria-pressed={visible}
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring">
            {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
    </span>;
}
