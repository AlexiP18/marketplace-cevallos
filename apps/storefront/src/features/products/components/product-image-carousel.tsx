'use client';

import {useEffect, useState, type KeyboardEvent} from 'react';
import {ProductImage} from '@/components/product-image';
import useEmblaCarousel from 'embla-carousel-react';
import {AnimatePresence, LazyMotion, domAnimation, useReducedMotion} from 'motion/react';
import * as m from 'motion/react-m';
import {ChevronLeft, ChevronRight, ZoomIn, X} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription, DialogClose} from '@/components/ui/dialog';

interface ProductImageCarouselProps {
    productName: string;
    images: Array<{id: string; preview: string; source: string}>;
}

export function ProductImageCarousel({images, productName}: ProductImageCarouselProps) {
    const t = useTranslations('Product');
    const reducedMotion = useReducedMotion();
    const [viewport, api] = useEmblaCarousel({loop: false, duration: reducedMotion !== false ? 0 : 25});
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        if (!api) return;
        const sync = () => setCurrentIndex(api.selectedScrollSnap());
        sync();
        api.on('select', sync);
        api.on('reInit', sync);
        return () => { api.off('select', sync); api.off('reInit', sync); };
    }, [api]);

    const selected = images[currentIndex] ?? images[0];
    if (!selected) {
        return <div className="flex aspect-square items-center justify-center rounded-2xl bg-muted text-muted-foreground">{t('noImage')}</div>;
    }
    const index = Math.min(currentIndex, images.length - 1);
    const onArrowKey = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'ArrowLeft') api?.scrollPrev();
            else api?.scrollNext();
        }
    };

    return (
        <LazyMotion features={domAnimation} strict>
            <Dialog>
                <div className="space-y-4" onKeyDown={onArrowKey}>
                    <div className="relative rounded-2xl border bg-card p-2">
                        <div ref={viewport} className="overflow-hidden rounded-xl">
                            <div className="flex touch-pan-y">
                                {images.map((image, imageIndex) => (
                                    <div key={image.id} inert={imageIndex !== index} className="min-w-0 flex-[0_0_100%]">
                                        <DialogTrigger render={<button type="button" className="relative block aspect-square w-full cursor-zoom-in rounded-xl focus-visible:outline-2 focus-visible:outline-offset-[-4px]" aria-label={t('gallery.enlarge', {name: productName, index: imageIndex + 1})}/>}>
                                            <ProductImage src={image.source} alt={t('gallery.imageAlt', {name: productName, index: imageIndex + 1})} fill draggable={false} className="object-contain p-4" sizes="(max-width: 1024px) 100vw, 50vw" priority={imageIndex === 0}/>
                                            <span className="absolute bottom-3 right-3 rounded-full border bg-background/90 p-2"><ZoomIn className="size-4" aria-hidden="true"/></span>
                                        </DialogTrigger>
                                    </div>
                                ))}
                            </div>
                        </div>
                        {images.length > 1 && (
                            <div className="pointer-events-none absolute inset-x-4 top-1/2 flex -translate-y-1/2 justify-between">
                                <Button type="button" variant="outline" size="icon" className="pointer-events-auto rounded-full bg-background/90" onClick={() => api?.scrollPrev()} disabled={index === 0} aria-label={t('gallery.previous')}><ChevronLeft aria-hidden="true"/></Button>
                                <Button type="button" variant="outline" size="icon" className="pointer-events-auto rounded-full bg-background/90" onClick={() => api?.scrollNext()} disabled={index === images.length - 1} aria-label={t('gallery.next')}><ChevronRight aria-hidden="true"/></Button>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                        <p>{t('gallery.hint')}</p>
                        <p role="status" aria-live="polite" className="shrink-0 tabular-nums">{t('gallery.counter', {current: index + 1, total: images.length})}</p>
                    </div>
                    {images.length > 1 && (
                        <div className="flex gap-3 overflow-x-auto p-1">
                            {images.map((image, imageIndex) => (
                                <button key={image.id} type="button" onClick={() => api?.scrollTo(imageIndex)} aria-pressed={index === imageIndex} aria-label={t('gallery.select', {index: imageIndex + 1})} className={`relative size-20 shrink-0 overflow-hidden rounded-xl border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 ${index === imageIndex ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : 'opacity-70 hover:opacity-100'}`}>
                                    <ProductImage src={image.preview} alt="" fill className="object-contain p-1" sizes="80px"/>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <DialogContent showCloseButton={false} className="gap-4 p-4 motion-reduce:animate-none sm:max-w-5xl sm:p-6" onKeyDown={onArrowKey}>
                    <div className="flex items-center justify-between gap-4">
                        <DialogTitle className="truncate">{productName}</DialogTitle>
                        <DialogClose render={<Button variant="ghost" size="icon" aria-label={t('gallery.close')}/>}><X aria-hidden="true"/></DialogClose>
                    </div>
                    <DialogDescription className="sr-only">{t('gallery.instructions')}</DialogDescription>
                    <div className="relative h-[60vh] overflow-hidden rounded-xl bg-card">
                        <AnimatePresence initial={false} mode="wait">
                            <m.div key={selected.id} initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} transition={{duration: reducedMotion !== false ? 0 : 0.16}} className="absolute inset-0">
                                <ProductImage src={selected.source} alt={t('gallery.imageAlt', {name: productName, index: index + 1})} fill className="object-contain" sizes="(max-width: 1024px) 100vw, 1000px"/>
                            </m.div>
                        </AnimatePresence>
                    </div>
                    <div className="flex items-center justify-between">
                        <Button variant="outline" size="icon" disabled={index === 0} onClick={() => api?.scrollPrev()} aria-label={t('gallery.previous')}><ChevronLeft aria-hidden="true"/></Button>
                        <p role="status" className="text-sm tabular-nums">{t('gallery.counter', {current: index + 1, total: images.length})}</p>
                        <Button variant="outline" size="icon" disabled={index === images.length - 1} onClick={() => api?.scrollNext()} aria-label={t('gallery.next')}><ChevronRight aria-hidden="true"/></Button>
                    </div>
                </DialogContent>
            </Dialog>
        </LazyMotion>
    );
}
