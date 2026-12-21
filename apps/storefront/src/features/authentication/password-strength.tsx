'use client';

import {useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type ComponentProps} from 'react';
import {m} from 'motion/react';
import {Timer} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {PasswordInput} from '@/components/ui/password-input';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, analysePassword} from './password-strength-model.mjs';

const LEVELS = [
    {key: 'level0', bar: 'bg-destructive', text: 'text-destructive'},
    {key: 'level1', bar: 'bg-destructive', text: 'text-destructive'},
    {key: 'level2', bar: 'bg-warning', text: 'text-warning'},
    {key: 'level3', bar: 'bg-success', text: 'text-success'},
    {key: 'level4', bar: 'bg-success', text: 'text-success'},
] as const;
const CHECKS = {length: 'checkLength', case: 'checkCase', mix: 'checkMix', pattern: 'checkPattern'} as const;
const FINDINGS = {word: 'findingWord', year: 'findingYear', run: 'findingRun', repeat: 'findingRepeat'} as const;

/**
 * Campo para elegir una contraseña, con su fuerza (ECOMM-213): registro, restablecer y cambiar. Todo se calcula en el
 * navegador; la contraseña no se envía para medirla. Sirve con react-hook-form (`value`) y con formularios sin estado.
 */
export function NewPasswordInput({value, defaultValue, onChange, className, 'aria-describedby': describedBy, ...props}: Omit<ComponentProps<'input'>, 'type'>) {
    const t = useTranslations('PasswordStrength');
    const calm = useCalmMotion();
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    const [inner, setInner] = useState(String(defaultValue ?? ''));
    const password = value === undefined ? inner : String(value);
    const analysis = useMemo(() => analysePassword(password), [password]);
    const level = LEVELS[analysis.score];

    // Al limpiar el formulario tras guardar, el medidor también vuelve al inicio. ECOMM-245: si la contraseña se escribió
    // antes de que la página terminara de cargar, empieza midiendo esa.
    useEffect(() => {
        const form = root.current?.closest('form');
        const typed = root.current?.querySelector('input')?.value;
        if (typed) setInner(typed);
        const reset = () => setInner('');
        form?.addEventListener('reset', reset);
        return () => form?.removeEventListener('reset', reset);
    }, []);

    const advice = analysis.advice === 'patterns'
        ? t('patterns', {findings: analysis.findings.slice(0, 2).map(finding => t(FINDINGS[finding.kind], {value: finding.value})).join(t('and'))})
        : t(analysis.advice, {min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH, count: password.length});

    return (
        <div ref={root} className="grid gap-2" data-password-strength={analysis.score}>
            <PasswordInput
                autoComplete="new-password"
                spellCheck={false}
                className={className}
                {...props}
                {...(value === undefined ? {defaultValue} : {value})}
                aria-describedby={[describedBy, `${id}-advice`].filter(Boolean).join(' ')}
                onChange={(event: ChangeEvent<HTMLInputElement>) => { setInner(event.target.value); onChange?.(event); }}
            />
            <div className="relative h-1.5 overflow-hidden rounded-full bg-input" aria-hidden="true">
                <m.div
                    className={cn('absolute inset-0 origin-left rounded-full transition-colors duration-300', level.bar)}
                    initial={false}
                    animate={{scaleX: analysis.fill}}
                    transition={calm ? {duration: 0} : {type: 'spring', stiffness: 260, damping: 30}}
                />
            </div>
            <div id={`${id}-advice`} className="grid min-h-10 content-start gap-1 text-xs">
                <p className="text-pretty">
                    {password && <strong className={cn('font-semibold', level.text)}>{t(level.key)}. </strong>}
                    <span className={password ? 'text-foreground' : 'text-muted-foreground'}>{advice}</span>
                </p>
                {password && <p className="flex items-start gap-1 text-muted-foreground">
                    <Timer className="mt-px size-3.5 shrink-0" aria-hidden="true"/>
                    <span>{t(`crack.${analysis.crack.unit as 'instant' | 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year' | 'century' | 'ages'}`, {count: analysis.crack.count})}</span>
                </p>}
            </div>
            {/* La fuerza se anuncia una vez por nivel, no con cada tecla. */}
            <span className="sr-only" role="status">{password ? t('levelAnnounce', {level: t(level.key)}) : ''}</span>
            <ul className="grid grid-cols-1 gap-x-3 gap-y-1.5 border-t pt-3 min-[360px]:grid-cols-2">
                {analysis.checks.map(check => <li key={check.id} className={cn('flex items-start gap-1.5 text-xs', check.met ? 'text-foreground' : 'text-muted-foreground')}>
                    <Tick met={check.met} calm={calm}/>
                    <span>{t(CHECKS[check.id], {min: PASSWORD_MIN_LENGTH})}<span className="sr-only"> ({t(check.met ? 'done' : 'missing')})</span></span>
                </li>)}
            </ul>
        </div>
    );
}

function Tick({met, calm}: {met: boolean; calm: boolean}) {
    return (
        <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true">
            <circle cx={8} cy={8} r={6.25} strokeWidth={1.5} className={cn('fill-none stroke-muted-foreground/60', met && 'opacity-0')}/>
            <m.circle cx={8} cy={8} r={7} className="fill-success" initial={false} animate={{scale: met ? 1 : 0.4, opacity: met ? 1 : 0}} transition={calm ? {duration: 0} : {type: 'spring', stiffness: 500, damping: 28}}/>
            <m.path d="M5 8.2 7.1 10.3 11 6.1" className="fill-none stroke-card" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" initial={false} animate={{pathLength: met ? 1 : 0, opacity: met ? 1 : 0}} transition={{duration: calm ? 0 : 0.2}}/>
        </svg>
    );
}
