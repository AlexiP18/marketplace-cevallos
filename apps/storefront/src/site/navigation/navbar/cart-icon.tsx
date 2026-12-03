'use client';

import {AnimatePresence, m, useReducedMotion} from 'motion/react';
import {ShoppingCart} from "lucide-react";
import {Button} from "@/components/ui/button";
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';


interface CartIconProps {
    cartItemCount: number;
}

export function CartIcon({cartItemCount}: CartIconProps) {
    const t = useTranslations('Navigation');
    const reduced = useReducedMotion();
    return (
        <Button render={<Link href="/cart" />} nativeButton={false} variant="ghost" size="icon" className="relative">
            <ShoppingCart className="h-5 w-5" aria-hidden="true"/>
            <AnimatePresence initial={false}>
                {cartItemCount > 0 && (
                    <m.span
                        key={cartItemCount}
                        initial={reduced ? false : {scale: 0.75, opacity: 0}}
                        animate={{scale: 1, opacity: 1}}
                        exit={reduced ? undefined : {scale: 0.75, opacity: 0}}
                        transition={reduced ? {duration: 0} : {type: 'spring', stiffness: 460, damping: 24}}
                        className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center"
                    >
                        {cartItemCount}
                    </m.span>
                )}
            </AnimatePresence>
            <span className="sr-only">{t('shoppingCart')}</span>
        </Button>
    );
}
