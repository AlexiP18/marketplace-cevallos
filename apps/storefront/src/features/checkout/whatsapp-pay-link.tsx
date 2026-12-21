'use client';

import type {ReactNode} from 'react';
import {whatsappHref} from '@/lib/whatsapp-link.mjs';

/** Logo de WhatsApp (Simple Icons, CC0) para el botón de contacto del pago. */
export function WhatsappGlyph({className = 'size-5'}: {className?: string}) {
    return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true" focusable="false">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
    </svg>;
}

/** Enlace wa.me: abre la app en el celular y WhatsApp Web en la computadora. Solo números de Ecuador (5939…).
 * En desarrollo puede abrir la bandeja local (ECOMM-194). */
export function whatsappPayHref(number: string | null | undefined, message: string): string | null {
    if (!number || !/^5939\d{8}$/.test(number)) return null;
    return whatsappHref(number, message);
}

/** Botón verde de WhatsApp para coordinar el pago con el taller (ECOMM-123). */
export function WhatsappPayLink({href, label, className = ''}: {href: string; label: string; className?: string}) {
    return <a href={href} target="_blank" rel="noopener noreferrer"
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0E6F3A] no-underline hover:no-underline px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0A562C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E6F3A] ${className}`}>
        <WhatsappGlyph/>
        <span>{label}</span>
    </a>;
}

/**
 * ECOMM-191: viñeta compacta de WhatsApp (32 px de alto) para la fila del nombre del taller. El texto visible es corto;
 * `label` da el nombre accesible completo.
 */
export function WhatsappPill({href, label, text}: {href: string; label: string; text: string}) {
    return <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}
              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full pointer-coarse:min-h-11 border border-[#0E6F3A]/50 bg-[#0E6F3A]/5 px-3 py-1 text-xs font-semibold text-[#0E6F3A] no-underline transition-colors hover:bg-[#0E6F3A]/15 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E6F3A] dark:text-emerald-300">
        <WhatsappGlyph className="size-4"/>
        <span>{text}</span>
    </a>;
}

/**
 * Pedido rápido al taller por WhatsApp (ECOMM-153): botón con borde verde, un icono y un mensaje ya escrito. Va junto
 * al botón principal «Coordinar por WhatsApp».
 */
export function WhatsappQuickLink({href, label, icon}: {href: string; label: string; icon: ReactNode}) {
    return <a href={href} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0E6F3A]/50 bg-background px-3 py-2 text-sm font-medium text-[#0E6F3A] no-underline transition-colors hover:bg-[#0E6F3A]/10 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E6F3A] dark:text-emerald-300">
        {icon}
        <span>{label}</span>
    </a>;
}
