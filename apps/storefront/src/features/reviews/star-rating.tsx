'use client';

import {useEffect, useId, useState} from 'react';
import {AnimatePresence, m, useMotionValue, useSpring, useTransform} from 'motion/react';
import {useTranslations} from 'next-intl';
import {cn} from '@/lib/utils';
import {useCalmMotion} from '@/lib/use-calm-motion';
import {StarShape} from './star-shape';

const STARS = [1, 2, 3, 4, 5];
const WORDS = ['word1', 'word2', 'word3', 'word4', 'word5'] as const;

/** Rasgos de la cara en cada calificación, de 1 a 5; entre una y otra se interpolan. */
const FACE = {
    smile: [-7, -3, 0, 5, 9],
    mouthW: [14, 13, 12, 16, 18],
    open: [0, 0, 0, 0, 5],
    eyeH: [2.6, 2.4, 2.6, 2.6, 0.9],
    eyeY: [24, 24, 24, 23.5, 24],
    brow: [16, 7, 0, -5, -9],
    browY: [16.5, 17.5, 17, 16, 15],
    hue: [28, 50, 80, 115, 145],
    browOn: [1, 0.85, 0, 0, 0],
};

function between(values: number[], position: number) {
    const index = Math.min(Math.max(Math.floor(position), 0), values.length - 2);
    const rest = Math.min(Math.max(position - index, 0), 1);
    return values[index] + (values[index + 1] - values[index]) * rest;
}

/** Cara dibujada que reacciona a las estrellas. Decorativa: la calificación se lee en las estrellas y en la palabra. */
function MoodFace({rating}: {rating: number}) {
    const calm = useCalmMotion();
    const target = useMotionValue(rating ? rating - 1 : 2);
    const mood = useSpring(target, {stiffness: 260, damping: 22});
    useEffect(() => {
        const next = rating ? rating - 1 : 2;
        if (calm) { target.jump(next); mood.jump(next); } else target.set(next);
    }, [rating, calm, target, mood]);
    const mouth = useTransform(mood, value => {
        const width = between(FACE.mouthW, value), smile = between(FACE.smile, value), open = between(FACE.open, value);
        const y = 33.5 - smile * 0.25;
        return `M ${24 - width / 2} ${y} Q 24 ${y + smile} ${24 + width / 2} ${y} Q 24 ${y + smile + open * 1.6} ${24 - width / 2} ${y} Z`;
    });
    const eyeRy = useTransform(mood, value => between(FACE.eyeH, value));
    const eyeY = useTransform(mood, value => between(FACE.eyeY, value));
    const browL = useTransform(mood, value => `rotate(${between(FACE.brow, value)} 17 ${between(FACE.browY, value)})`);
    const browR = useTransform(mood, value => `rotate(${-between(FACE.brow, value)} 31 ${between(FACE.browY, value)})`);
    const browY = useTransform(mood, value => between(FACE.browY, value));
    const fill = useTransform(mood, value => `oklch(0.86 0.12 ${between(FACE.hue, value)})`);
    const cheeks = useTransform(mood, [2.6, 4], [0, 0.45]);
    const brows = useTransform(mood, value => between(FACE.browOn, value));
    return (
        <svg viewBox="0 0 48 48" className={cn('size-14 shrink-0 transition-opacity duration-200', !rating && 'opacity-60')} aria-hidden="true">
            <m.circle cx={24} cy={24} r={22} style={{fill}}/>
            <m.ellipse className="fill-rose-400" cx={11.5} cy={29} rx={2.8} ry={1.7} style={{opacity: cheeks}}/>
            <m.ellipse className="fill-rose-400" cx={36.5} cy={29} rx={2.8} ry={1.7} style={{opacity: cheeks}}/>
            <m.line className="stroke-neutral-800" strokeLinecap="round" strokeWidth={2} style={{opacity: brows}} transform={browL} x1={13.5} x2={20.5} y1={browY} y2={browY}/>
            <m.line className="stroke-neutral-800" strokeLinecap="round" strokeWidth={2} style={{opacity: brows}} transform={browR} x1={27.5} x2={34.5} y1={browY} y2={browY}/>
            <m.ellipse className="fill-neutral-800" cx={17} cy={eyeY} rx={2.2} ry={eyeRy}/>
            <m.ellipse className="fill-neutral-800" cx={31} cy={eyeY} rx={2.2} ry={eyeRy}/>
            <m.path className="fill-neutral-800 stroke-neutral-800" d={mouth} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}/>
        </svg>
    );
}

/**
 * Calificación de 1 a 5 (ECOMM-213, de «Star & Emoji Rating» de devl.dev). Son cinco opciones de un grupo de radio: se
 * eligen con las flechas y se anuncian. Solo estrellas enteras, como exige el servidor.
 */
export function StarRating({value, onChange, invalid, describedBy}: {value: number; onChange: (value: number) => void; invalid?: boolean; describedBy?: string}) {
    const t = useTranslations('Reviews');
    const name = useId();
    const calm = useCalmMotion();
    const [hover, setHover] = useState(0);
    const [pop, setPop] = useState(0);
    const shown = hover || value;
    return (
        <fieldset role="radiogroup" className="min-w-0" aria-invalid={invalid || undefined} aria-describedby={describedBy}>
            <legend className="mb-2 text-sm font-medium">{t('ratingLegend')}</legend>
            <div className="flex items-center gap-3">
                <MoodFace rating={shown}/>
                <div className="min-w-0 flex-1">
                    {/* Las estrellas se encogen con la tarjeta: a 280 px cada una conserva más de 24 px de ancho. */}
                    <div className="-ml-1 flex" onMouseLeave={() => setHover(0)}>
                        {STARS.map(star => <label key={star} onMouseEnter={() => setHover(star)} className="relative min-w-0 max-w-10 flex-1 cursor-pointer rounded-md p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary">
                            <input type="radio" name={name} value={star} checked={value === star} className="sr-only" onChange={() => { onChange(star); setPop(count => count + 1); }}/>
                            <m.span
                                key={pop && star <= value ? `${star}-${pop}` : star}
                                className="block aspect-square w-full"
                                initial={false}
                                animate={!calm && pop > 0 && star <= value ? {scale: [1, 1.15, 0.97, 1]} : {scale: 1}}
                                transition={{duration: 0.36, delay: star * 0.03, times: [0, 0.35, 0.7, 1]}}
                            >
                                <StarShape filled={star <= shown}/>
                            </m.span>
                            <span className="sr-only">{t('ratingOption', {rating: star})}</span>
                        </label>)}
                    </div>
                    <div className="relative h-5 text-sm" aria-hidden="true">
                        <AnimatePresence initial={false}>
                            <m.span
                                key={shown}
                                className={cn('absolute inset-x-0 truncate', shown ? 'font-medium' : 'text-muted-foreground')}
                                initial={calm ? {opacity: 0} : {opacity: 0, y: 8}}
                                animate={{opacity: 1, y: 0}}
                                exit={calm ? {opacity: 0} : {opacity: 0, y: -8}}
                                transition={{duration: 0.16}}
                            >{shown ? `${shown} · ${t(WORDS[shown - 1])}` : t('ratingPick')}</m.span>
                        </AnimatePresence>
                    </div>
                </div>
            </div>
        </fieldset>
    );
}
