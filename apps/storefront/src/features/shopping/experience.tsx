'use client';

import {PurchaseProvider} from '@/features/catalog/purchase';
import {LazyMotion, domAnimation, MotionConfig} from 'motion/react';
import type {ReactNode} from 'react';

export function ShoppingExperience({children}: {children: ReactNode}) {
    return <PurchaseProvider><LazyMotion features={domAnimation}><MotionConfig reducedMotion="user">{children}</MotionConfig></LazyMotion></PurchaseProvider>;
}
