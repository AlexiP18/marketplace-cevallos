'use client';

import {useTranslations} from 'next-intl';
import {m, useReducedMotion} from 'motion/react';
import {Heart, ArrowRight, Footprints, Volume2, VolumeX, X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetClose} from '@/components/ui/sheet';
import {Link} from '@/platform/i18n/navigation';
import {toggleSavedProduct, toggleSound, useShoppingPreferences} from './preferences';
import {useSignedIn} from '@/features/authentication/session-store';
import {useLoginRequired} from '@/features/authentication/login-required';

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
            <m.span animate={{scale: active && !reduced ? [1, 1.25, 1] : 1}} transition={{duration: 0.25}}>
                <Heart className={active ? 'size-4 fill-current text-primary' : 'size-4'} aria-hidden="true"/>
            </m.span>
        </Button>
        {dialog}
    </>;
}

export function SoundToggle() {
    const t = useTranslations('Shopping');
    const {sound} = useShoppingPreferences();
    const Icon = sound ? Volume2 : VolumeX;
    return <Button type="button" variant="ghost" size="icon" aria-pressed={sound} aria-label={t(sound ? 'disableSound' : 'enableSound')}
        title={t(sound ? 'disableSound' : 'enableSound')} onClick={toggleSound}>
        <Icon className="size-4" aria-hidden="true"/>
    </Button>;
}

export function SavedProducts() {
    const t = useTranslations('Shopping');
    const {saved} = useShoppingPreferences();
    const signedIn = useSignedIn() === true;
    const {requireLogin, dialog} = useLoginRequired('favorites');
    if (!signedIn) return <>
        <Button variant="ghost" size="icon" aria-label={t('savedTitle')} onClick={requireLogin}>
            <Heart className="size-5" aria-hidden="true"/>
        </Button>
        {dialog}
    </>;
    return <Sheet>
        <SheetTrigger render={<Button variant="ghost" size="icon" className="relative"/>} aria-label={t('savedCount', {count: saved.length})}>
            <Heart className="size-5" aria-hidden="true"/>
            {saved.length > 0 && <span className="shopping-count" aria-hidden="true">{saved.length}</span>}
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-md" showCloseButton={false}>
            <SheetHeader className="border-b p-6 pr-14">
                <SheetTitle className="text-xl font-semibold">{t('savedTitle')}</SheetTitle>
                <SheetDescription>{t('savedDescription')}</SheetDescription>
            </SheetHeader>
            <SheetClose render={<Button variant="ghost" size="icon" className="absolute right-4 top-4"/>} aria-label={t('close')}>
                <X className="size-4" aria-hidden="true"/>
            </SheetClose>
            {saved.length ? <ul className="flex-1 overflow-y-auto px-6">
                {saved.map(product => <li key={product.id} className="flex items-center gap-3 border-b py-4">
                    <SheetClose nativeButton={false} render={<Link href={`/product/${encodeURIComponent(product.slug)}`} className="flex min-w-0 flex-1 items-center gap-3 font-medium"/>}>
                        <ProductThumbnail src={product.image} name={product.name}/>
                        <span className="min-w-0 flex-1 break-words">{product.name}</span><ArrowRight className="size-4 shrink-0" aria-hidden="true"/>
                    </SheetClose>
                    <Button variant="ghost" size="icon" aria-label={t('removeNamed', {name: product.name})} onClick={() => toggleSavedProduct(product)}><X className="size-4" aria-hidden="true"/></Button>
                </li>)}
            </ul> : <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 py-16 text-center">
                <Heart className="size-10 text-muted-foreground" aria-hidden="true"/>
                <h3 className="text-lg font-semibold">{t('emptyTitle')}</h3><p className="text-muted-foreground">{t('emptyDescription')}</p>
                <SheetClose nativeButton={false} render={<Link href="/search" className="font-semibold text-primary underline underline-offset-4"/>}>{t('browse')}</SheetClose>
            </div>}
        </SheetContent>
    </Sheet>;
}

/** Foto del modelo en el panel de favoritos y en el carrito lateral (ECOMM-115). Sin foto, un ícono. */
export function ProductThumbnail({src, name}: {src?: string | null; name: string}) {
    return <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white">
        {src
            ? <img src={src} alt={name} loading="lazy" className="size-full object-contain p-1"/>
            : <Footprints className="size-6 text-muted-foreground" aria-hidden="true"/>}
    </span>;
}
