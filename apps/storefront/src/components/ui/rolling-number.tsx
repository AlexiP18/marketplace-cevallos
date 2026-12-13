'use client';

import {m} from 'motion/react';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Cifras que ruedan al cambiar (ECOMM-213, de «Cart Drawer» y «Tool Receipt» de devl.dev). El lector de pantalla recibe
 * el texto completo; las columnas de dígitos son decorativas.
 */
export function RollingNumber({text, className}: {text: string; className?: string}) {
    const calm = useCalmMotion();
    const chars = [...text];
    return (
        <span className={cn('inline-flex whitespace-nowrap tabular-nums leading-none', className)}>
            <span className="sr-only">{text}</span>
            <span aria-hidden="true" className="inline-flex [--row:1.3em]">
                {chars.map((char, index) => {
                    // La clave cuenta desde el final: las unidades conservan su columna aunque el número gane un dígito.
                    const key = chars.length - index;
                    if (!/\d/.test(char)) return <span key={`s${key}`} className="inline-block h-(--row) whitespace-pre leading-(--row)">{char}</span>;
                    return (
                        <span key={`d${key}`} className="relative inline-block h-(--row) overflow-hidden">
                            <span className="invisible block leading-(--row)">0</span>
                            <m.span
                                className="absolute inset-x-0 top-0 flex flex-col items-center"
                                initial={false}
                                animate={{y: `${-Number(char) * 10}%`}}
                                transition={calm ? {duration: 0} : {type: 'spring', stiffness: 280, damping: 32}}
                            >
                                {DIGITS.map(digit => <span key={digit} className="block h-(--row) leading-(--row)">{digit}</span>)}
                            </m.span>
                        </span>
                    );
                })}
            </span>
        </span>
    );
}
