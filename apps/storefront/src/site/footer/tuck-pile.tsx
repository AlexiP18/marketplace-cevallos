'use client';

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type {ShowcasePhoto} from '@/features/products/showcase-photos';
import {PILE, leanFor, nextPin, visibleCards} from './pile-model.mjs';
import styles from './tuck-pile.module.css';

export interface TuckPileLabels {
    headline: [string, string];
    intro: string;
    note: string[];
    sketch: string;
    sketchSize: string;
    sketchSole: string;
    sketchUpper: string;
    help: string;
}

const CALM = '(prefers-reduced-motion: reduce)';
const NOTE = PILE.find(card => card.kind === 'note')!;

/**
 * Pila de fotos del pie (ECOMM-213, de «Tuck Pile Footer» de 21st.dev): fotos de productos publicados, una nota a mano y
 * un boceto, metidos detrás del panel de enlaces. Señalar, enfocar o tocar una carta la levanta; un clic la deja fija.
 * Bajo la nota hay un sticker que lleva a Ayuda: es un atajo, el mismo enlace está en el panel.
 */
export function TuckPile({photos, labels, helpHref, handFont}: {photos: ShowcasePhoto[]; labels: TuckPileLabels; helpHref: string; handFont: string}) {
    const root = useRef<HTMLDivElement>(null);
    const [inView, setInView] = useState(false);
    const [arriving, setArriving] = useState(true);
    const [hover, setHover] = useState<string | null>(null);
    const [focus, setFocus] = useState<string | null>(null);
    const [pinned, setPinned] = useState<string | null>(null);
    const [settling, setSettling] = useState<string[]>([]);
    const [broken, setBroken] = useState<number[]>([]);

    useEffect(() => {
        const element = root.current;
        if (!element) return;
        let timer = 0;
        const observer = new IntersectionObserver(entries => {
            // También si ya se pasó de largo (la tecla Fin, un enlace al pie): la pila no se queda escondida.
            if (!entries.some(entry => entry.isIntersecting || entry.boundingClientRect.bottom < 0)) return;
            observer.disconnect();
            setInView(true);
            timer = window.setTimeout(() => setArriving(false), 1500);
        }, {threshold: 0.2});
        observer.observe(element);
        return () => { observer.disconnect(); window.clearTimeout(timer); };
    }, []);

    const isUp = (id: string) => inView && (hover === id || focus === id || pinned === id);
    /** La carta que baja sigue por encima de las demás hasta volver a su sitio. */
    const settle = (id: string) => { if (!window.matchMedia(CALM).matches) setSettling(list => list.includes(id) ? list : [...list, id]); };
    const enter = (id: string) => (event: PointerEvent) => { if (event.pointerType === 'mouse') setHover(id); };
    const leave = (id: string) => (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        setHover(current => current === id ? null : current);
        settle(id);
    };
    const blur = (id: string) => () => { setFocus(current => current === id ? null : current); settle(id); };
    const lean = (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType !== 'mouse' || window.matchMedia(CALM).matches) return;
        const card = event.currentTarget, box = card.getBoundingClientRect();
        const {tilt, shift} = leanFor((event.clientX - (box.left + box.width / 2)) / card.offsetWidth, card.offsetWidth);
        card.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
        card.style.setProperty('--shift', `${shift.toFixed(1)}px`);
    };
    const cards = visibleCards(photos.map((_, index) => index).filter(index => !broken.includes(index)));
    const noteUp = isUp(NOTE.id);

    return (
        <div ref={root} className={`${styles.root} ${handFont}`} data-in={inView || undefined} data-arriving={(inView && arriving) || undefined} data-tuck-pile>
            <div className={`container mx-auto px-4 ${styles.inner}`}>
                <div className={styles.copy}>
                    <p className="font-display text-3xl font-bold leading-tight tracking-tight lg:text-4xl"><span className="block">{labels.headline[0]}</span><span className="block">{labels.headline[1]}</span></p>
                    <p className="max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">{labels.intro}</p>
                </div>
                <div className={styles.stage}>
                    {cards.map((card, index) => {
                        const photo = card.kind === 'photo' ? photos[card.photo ?? 0] : null;
                        const up = isUp(card.id);
                        return (
                            <button
                                key={card.id}
                                type="button"
                                className={`${styles.card} ${card.kind === 'note' ? styles.note : card.kind === 'sketch' ? styles.sketch : ''}`}
                                style={{'--wcx': card.cx, '--ncx': card.ncx, '--wrest': card.rest, '--nrest': card.nrest, '--wlift': card.lift, '--nlift': card.nlift, '--rr': card.rr, '--lr': card.lr, '--dx': card.dx, '--z': card.z, '--i': index} as CSSProperties}
                                data-up={up || undefined}
                                data-settling={(!up && settling.includes(card.id)) || undefined}
                                aria-pressed={pinned === card.id}
                                aria-label={photo ? photo.name : card.kind === 'note' ? labels.note.join(' ') : labels.sketch}
                                onPointerEnter={enter(card.id)}
                                onPointerMove={lean}
                                onPointerLeave={leave(card.id)}
                                onFocus={() => setFocus(card.id)}
                                onBlur={blur(card.id)}
                                onClick={() => setPinned(current => nextPin(current, card.id))}
                                onTransitionEnd={event => { if (event.target === event.currentTarget && event.propertyName === 'transform') setSettling(list => list.filter(id => id !== card.id)); }}
                            >
                                <span className={styles.face} aria-hidden="true">
                                    {photo && <>
                                        <span className={styles.photo}><Image src={photo.src} alt="" width={220} height={220} draggable={false} onError={() => setBroken(list => [...list, card.photo ?? 0])}/></span>
                                        <span className={styles.caption}>{photo.name}</span>
                                    </>}
                                    {card.kind === 'note' && <>
                                        <span className={styles.holes}>{Array.from({length: 9}, (_, hole) => <i key={hole}/>)}</span>
                                        <span className={styles.hand}>{labels.note.map(line => <span key={line}>{line}</span>)}</span>
                                    </>}
                                    {card.kind === 'sketch' && <Sketch labels={labels}/>}
                                </span>
                            </button>
                        );
                    })}
                    <Link
                        href={helpHref}
                        className={styles.sticker}
                        style={{'--wcx': NOTE.cx, '--ncx': NOTE.ncx} as CSSProperties}
                        data-up={noteUp || undefined}
                        aria-label={labels.help}
                        tabIndex={noteUp ? 0 : -1}
                        aria-hidden={!noteUp}
                        onPointerEnter={enter(NOTE.id)}
                        onPointerLeave={leave(NOTE.id)}
                        onFocus={() => setFocus(NOTE.id)}
                        onBlur={blur(NOTE.id)}
                    >
                        <Sticker/>
                    </Link>
                </div>
            </div>
        </div>
    );
}

/** Boceto de un zapato en tiza: suela, capellada y talla. */
function Sketch({labels}: {labels: TuckPileLabels}) {
    return (
        <svg viewBox="0 0 200 320">
            <g fill="none" stroke="var(--chalk)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M26 112 C24 92 30 72 34 56 C46 64 60 64 70 56 C84 78 104 88 132 92 C160 96 176 104 176 118 Z"/>
                <path d="M22 114 L178 118 C180 128 174 134 164 134 L34 130 C24 130 20 124 22 114 Z"/>
                <path d="M76 66 L88 56 M86 76 L98 65 M98 84 L109 73 M112 89 L121 78" strokeWidth="2"/>
                <path d="M134 92 C130 102 132 110 138 117" strokeWidth="1.8"/>
                <path d="M40 100 C56 92 66 100 80 104" strokeWidth="1.8" strokeDasharray="4 5"/>
            </g>
            <g fill="none" stroke="var(--chalk-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 156 L178 156 M28 150 L22 156 L28 162 M172 150 L178 156 L172 162"/>
                <path d="M62 232 C70 208 66 180 58 142 M54 152 L58 141 L66 149"/>
                <path d="M140 214 C152 190 148 150 128 108 M127 120 L128 107 L139 113"/>
            </g>
            <g fill="var(--chalk)" style={{fontFamily: 'var(--font-hand), cursive'}} fontSize="21">
                <text x="100" y="182" textAnchor="middle">{labels.sketchSize}</text>
                <text x="30" y="254">{labels.sketchSole}</text>
                <text x="104" y="236">{labels.sketchUpper}</text>
            </g>
        </svg>
    );
}

/** Sticker troquelado: una caja de zapatos con una carta. */
function Sticker() {
    const box = 'M28 70 L122 70 L116 126 C115 131 112 134 107 134 L43 134 C38 134 35 131 34 126 Z';
    const lid = 'M22 54 L128 54 L126 72 L24 72 Z';
    const letter = 'M50 22 L104 16 L108 54 L54 58 Z';
    return (
        <svg viewBox="0 0 150 150" aria-hidden="true">
            <g stroke="#fff" strokeWidth="14" strokeLinejoin="round" fill="#fff"><path d={box}/><path d={lid}/><path d={letter}/></g>
            <g stroke="#0F172A" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
                <path d={letter} fill="#fff"/>
                <path d="M50 22 L80 42 L104 16" fill="none"/>
                <path d={box} fill="#F6E3D6"/>
                <path d={lid} fill="#E49A70"/>
                <circle cx="62" cy="96" r="3.4" fill="#0F172A"/><circle cx="88" cy="96" r="3.4" fill="#0F172A"/>
                <path d="M65 109 C71 117 80 117 86 109" fill="none"/>
            </g>
        </svg>
    );
}
