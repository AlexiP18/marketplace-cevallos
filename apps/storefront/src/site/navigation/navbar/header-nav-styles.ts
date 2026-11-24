/**
 * Estilo de los enlaces de la barra de menús (ECOMM-115): marca la sección actual (`aria-current="page"`, color ámbar
 * y una barra inferior) y, al pasar el mouse, aclara el fondo sin tapar el texto del encabezado oscuro.
 *
 * Va en un módulo sin `'use client'`: lo usan también componentes de servidor (el enlace provisional de
 * `header-nav-links.tsx`). Exportado desde un módulo de cliente llegaría al servidor como una referencia, no como texto.
 */
export const headerNavLinkClass = 'relative inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-2 text-sm text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:bg-white/10 aria-[current=page]:font-semibold aria-[current=page]:text-amber-200 after:pointer-events-none after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-amber-300 after:opacity-0 after:transition-opacity aria-[current=page]:after:opacity-100';
