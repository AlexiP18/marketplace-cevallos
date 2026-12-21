'use client';

import {useEffect, useState} from 'react';
import {useTranslations} from 'next-intl';
import {AnimatePresence, m, useReducedMotion} from 'motion/react';
import {Heart, ArrowRight, Footprints, Ruler, Store, Volume2, VolumeX, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetClose} from '@/components/ui/sheet';
import {Link} from '@/platform/i18n/navigation';
import {toggleSavedProduct, toggleSound, useShoppingPreferences} from './preferences';
import {useSignedIn} from '@/features/authentication/session-store';
import {useLoginRequired} from '@/features/authentication/login-required';
import {Price} from '@/features/pricing/price';
import {getFavoriteDetails} from './favorites-actions';
import {sizesLabel, type FavoriteDetail} from './favorites-model.mjs';

type SavableProduct = {id: string; name: string; slug: string; image?: string | null};

/** Favoritos solo con sesión (ECOMM-115): sin ella, el corazón muestra el aviso para iniciar sesión. */
export function SaveProductButton({product}: {product: SavableProduct}) {
    const t = useTranslations('Shopping');
    const {saved} = useShoppingPreferences();
    const signedIn = useSignedIn() === true;
    const {requireLogin, dialog} = useLoginRequired('favorites');
    const active = signedIn && saved.some(item => item.id === product.id);
    const reduced = useReducedMotion();
    return <>
        <Button type="button" variant="outline" size="icon" className="save-product" aria-pressed={active}
            aria-label={t(active ? 'removeNamed' : 'saveNamed', {name: product.name})}
            onClick={() => signedIn ? toggleSavedProduct({...product, image: product.image ?? undefined}) : requireLogin()}>
            <m.span
                key={active ? 'saved' : 'unsaved'}
                initial={false}
                animate={active && !reduced ? {scale: [1, 1.24, 1]} : {scale: 1}}
                transition={{duration: reduced ? 0 : 0.24}}
                className="inline-flex items-center justify-center"
            >
                <Heart className={active ? 'size-4 fill-current text-primary' : 'size-4'} aria-hidden="true"/>
            </m.span>
        </Button>
        {dialog}
    </>;
}

export function SoundToggle() {
    const t = useTranslations('Shopping');
    const {sound} = useShoppingPreferences();
    const reduced = useReducedMotion();
    const Icon = sound ? Volume2 : VolumeX;
    return <Button type="button" variant="ghost" size="icon" aria-pressed={sound} aria-label={t(sound ? 'disableSound' : 'enableSound')}
        title={t(sound ? 'disableSound' : 'enableSound')} onClick={toggleSound}>
        <AnimatePresence mode="wait" initial={false}>
            <m.span
                key={sound ? 'on' : 'off'}
                initial={reduced ? false : {opacity: 0, scale: 0.82}}
                animate={{opacity: 1, scale: 1}}
                exit={reduced ? undefined : {opacity: 0, scale: 0.82}}
                transition={{duration: reduced ? 0 : 0.14}}
                className="inline-flex items-center justify-center"
            >
                <Icon className="size-4" aria-hidden="true"/>
            </m.span>
        </AnimatePresence>
    </Button>;
}

/**
 * ECOMM-140: al abrir el panel se consultan la foto, el precio, el taller, la disponibilidad y las tallas de cada
 * favorito. Mientras llegan (o si la API no responde) se muestra lo guardado en el navegador.
 */
function useFavoriteDetails(ids: string[], open: boolean) {
    const [details, setDetails] = useState<Record<string, FavoriteDetail>>({});
    const key = ids.join(',');
    useEffect(() => {
        if (!open || !key) return;
        let cancelled = false;
        void getFavoriteDetails(key.split(',')).then(result => { if (!cancelled) setDetails(result); }).catch(() => {});
        return () => { cancelled = true; };
    }, [open, key]);
    return details;
}

export function SavedProducts() {
    const t = useTranslations('Shopping');
    const {saved} = useShoppingPreferences();
    const signedIn = useSignedIn() === true;
    const {requireLogin, dialog} = useLoginRequired('favorites');
    const [open, setOpen] = useState(false);
    const reduced = useReducedMotion();
    const details = useFavoriteDetails(saved.map(product => product.id), open && signedIn);
    if (!signedIn) return <>
        <Button variant="ghost" size="icon" aria-label={t('savedTitle')} onClick={requireLogin}>
            <Heart className="size-5" aria-hidden="true"/>
        </Button>
        {dialog}
    </>;
    return <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger render={<Button variant="ghost" size="icon" className="relative"/>} aria-label={t('savedCount', {count: saved.length})}>
            <Heart className="size-5" aria-hidden="true"/>
            <AnimatePresence initial={false}>
                {saved.length > 0 && (
                    <m.span
                        key={saved.length}
                        initial={reduced ? false : {scale: 0.75, opacity: 0}}
                        animate={{scale: 1, opacity: 1}}
                        exit={reduced ? undefined : {scale: 0.75, opacity: 0}}
                        transition={reduced ? {duration: 0} : {type: 'spring', stiffness: 460, damping: 24}}
                        className="shopping-count"
                        aria-hidden="true"
                    >
                        {saved.length}
                    </m.span>
                )}
            </AnimatePresence>
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-md" showCloseButton={false}>
            <SheetHeader className="border-b p-6 pr-14">
                <SheetTitle className="text-xl font-semibold">{t('savedTitle')}</SheetTitle>
                <SheetDescription>{t('savedDescription')}</SheetDescription>
            </SheetHeader>
            <SheetClose render={<Button variant="ghost" size="icon" className="absolute right-4 top-4"/>} aria-label={t('close')}>
                <X className="size-4" aria-hidden="true"/>
            </SheetClose>
            {saved.length ? <ul className="flex-1 overflow-y-auto px-6" data-favorites>
                {saved.map(product => {
                    const detail = details[product.id];
                    const sizes = detail ? sizesLabel(detail.sizes) : '';
                    return <li key={product.id} className="flex items-start gap-3 border-b py-4" data-favorite={product.id}>
                        <SheetClose nativeButton={false} render={<Link href={`/product/${encodeURIComponent(product.slug)}`} className="flex min-w-0 flex-1 items-start gap-3"/>}>
                            <ProductThumbnail src={detail?.image ?? product.image} name={product.name} size="lg"/>
                            <span className="min-w-0 flex-1 space-y-1">
                                <span className="block break-words font-semibold leading-snug">{product.name}</span>
                                {detail?.workshopName && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Store className="size-3.5 shrink-0" aria-hidden="true"/><span className="truncate">{detail.workshopName}</span></span>}
                                {detail?.priceMin != null && <span className="block text-sm font-semibold text-primary">
                                    {detail.priceMax != null && detail.priceMax !== detail.priceMin
                                        ? <>{t('priceFrom')} <Price value={detail.priceMin} currencyCode={detail.currencyCode}/></>
                                        : <Price value={detail.priceMin} currencyCode={detail.currencyCode}/>}
                                </span>}
                                {detail && <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                                    <span className={`rounded-full px-2 py-0.5 font-medium ${detail.inStock ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-muted text-muted-foreground'}`}>{t(detail.inStock ? 'inStock' : 'outOfStock')}</span>
                                    {sizes && <span className="flex items-center gap-1 text-muted-foreground"><Ruler className="size-3.5" aria-hidden="true"/>{t('sizesAvailable', {sizes})}</span>}
                                </span>}
                            </span>
                            <ArrowRight className="mt-1 size-4 shrink-0" aria-hidden="true"/>
                        </SheetClose>
                        <Button variant="ghost" size="icon" aria-label={t('removeNamed', {name: product.name})} onClick={() => toggleSavedProduct(product)}><X className="size-4" aria-hidden="true"/></Button>
                    </li>;
                })}
            </ul> : <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 py-16 text-center">
                <Heart className="size-10 text-muted-foreground" aria-hidden="true"/>
                <h3 className="text-lg font-semibold">{t('emptyTitle')}</h3><p className="text-muted-foreground">{t('emptyDescription')}</p>
                <SheetClose nativeButton={false} render={<Link href="/search" className="font-semibold text-primary underline underline-offset-4"/>}>{t('browse')}</SheetClose>
            </div>}
        </SheetContent>
    </Sheet>;
}

/** Foto del modelo en el panel de favoritos y en el carrito lateral (ECOMM-115). Sin foto, un ícono. */
export function ProductThumbnail({src, name, size = 'md'}: {src?: string | null; name: string; size?: 'md' | 'lg'}) {
    // ECOMM-165: si la foto no carga (borrada de la cuenta del taller), el mismo icono que sin foto.
    const [failed, setFailed] = useState<string | null>(null);
    return <span className={`relative grid ${size === 'lg' ? 'size-20' : 'size-16'} shrink-0 place-items-center overflow-hidden rounded-lg border bg-white`}>
        {src && failed !== src
            ? <img src={src} alt={name} loading="lazy" className="absolute inset-0 size-full object-contain p-1" onError={() => setFailed(src)}/>
            : <><Footprints className="size-6 text-muted-foreground" aria-hidden="true"/>{src && <span className="sr-only">{name}</span>}</>}
    </span>;
}
