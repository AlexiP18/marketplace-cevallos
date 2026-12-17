'use client';

import {motion, useMotionValue, useReducedMotion, useSpring, useTransform} from 'motion/react';
import {type PointerEvent, type ReactNode, useRef} from 'react';
import {cn} from '@/lib/utils';

export interface TiltEffectProps {
    children: ReactNode;
    /** Grados máximos de inclinación en cada eje. */
    tiltFactor?: number;
    perspective?: number;
    className?: string;
}

/** El resorte se asienta en menos de 500 ms. */
const SPRING = {damping: 30, stiffness: 400, mass: 0.5};

/**
 * ECOMM-244: inclina el contenido hacia el cursor, del estilo «Tilt Effect» de 21st.dev. Solo responde al mouse: con
 * pantalla táctil, lápiz o «reducir movimiento» queda quieto. Al salir el cursor vuelve a su lugar.
 */
export function TiltEffect({children, tiltFactor = 6, perspective = 1000, className}: TiltEffectProps) {
    const ref = useRef<HTMLDivElement>(null);
    const reduce = useReducedMotion();
    // Posición del cursor de -0,5 a 0,5 respecto al centro; así no hace falta medir al cambiar el tamaño.
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const rotateX = useTransform(useSpring(y, SPRING), [-0.5, 0.5], [tiltFactor, -tiltFactor]);
    const rotateY = useTransform(useSpring(x, SPRING), [-0.5, 0.5], [-tiltFactor, tiltFactor]);

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (reduce || event.pointerType !== 'mouse' || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        x.set((event.clientX - rect.left) / rect.width - 0.5);
        y.set((event.clientY - rect.top) / rect.height - 0.5);
    };
    const reset = () => { x.set(0); y.set(0); };

    return <div ref={ref} className={cn('[transform-style:preserve-3d]', className)} style={{perspective}} onPointerMove={onPointerMove} onPointerLeave={reset} data-tilt>
        <motion.div className="h-full" style={reduce ? undefined : {rotateX, rotateY}}>{children}</motion.div>
    </div>;
}

export default TiltEffect;
