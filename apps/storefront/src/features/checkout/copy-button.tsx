'use client';

import {useState} from 'react';
import {AnimatePresence, m, useReducedMotion} from 'motion/react';
import {Check, Copy} from 'lucide-react';
import {useTranslations} from 'next-intl';

/**
 * Copia un dato del pago (número de cuenta, importe, código) para pegarlo en la app del banco (ECOMM-92). Confirma
 * con un mensaje que los lectores de pantalla anuncian.
 */
/** `text` cambia el texto visible, p. ej. «Copiar todo» para la cuenta completa (ECOMM-133). */
export function CopyButton({value, label, text}: {value: string; label: string; text?: string}) {
    const t = useTranslations('Checkout');
    const [copied, setCopied] = useState(false);
    const reduced = useReducedMotion();
    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    }
    return <button type="button" onClick={copy}
                   className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <AnimatePresence mode="wait" initial={false}>
            <m.span
                key={copied ? 'copied' : 'copy'}
                initial={reduced ? false : {opacity: 0, scale: 0.78}}
                animate={{opacity: 1, scale: 1}}
                exit={reduced ? undefined : {opacity: 0, scale: 0.78}}
                transition={{duration: reduced ? 0 : 0.15}}
                className="inline-flex items-center justify-center"
            >
                {copied ? <Check className="size-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true"/> : <Copy className="size-3.5" aria-hidden="true"/>}
            </m.span>
        </AnimatePresence>
        <span aria-live="polite">{copied ? t('copied') : text ?? t('copy')}</span>
        <span className="sr-only">{label}</span>
    </button>;
}
