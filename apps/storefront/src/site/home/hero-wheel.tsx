'use client';

import {useEffect, useState, type ReactNode} from 'react';
import {PhotoWheel, type WheelPhoto} from '@/components/ui/photo-wheel';
import {usePriceText} from '@/features/pricing/price';

export type HeroWheelProduct = {id: string; name: string; slug: string; image: string; price: number; fromPrice: boolean; currencyCode: string};

/** Fisher-Yates: cada carga de la página muestra el calzado en otro orden. */
export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/**
 * ECOMM-227: el hero con la rueda de fotos. El servidor manda un grupo de modelos (en caché) y el navegador lo baraja al
 * cargar, así el orden cambia en cada visita sin dejar la portada sin caché. Hasta barajar, la rueda queda vacía y la
 * apertura empieza con el orden nuevo.
 */
export function HeroWheel({products, labels, children}: {
    products: HeroWheelProduct[];
    labels: {region: string; pause: string; play: string; from: string};
    children: ReactNode;
}) {
    const priceText = usePriceText();
    const [items, setItems] = useState<WheelPhoto[]>([]);
    useEffect(() => {
        setItems(shuffle(products).map(product => {
            const price = priceText(product.price, product.currencyCode);
            return {
                id: product.id,
                src: product.image,
                alt: product.name,
                name: product.name,
                price: product.fromPrice ? `${labels.from} ${price}` : price,
                href: `/product/${product.slug}`,
            };
        }));
        // Solo al cargar: un nuevo orden por visita.
    }, [products]);
    return <PhotoWheel items={items} labels={labels} className="photo-wheel-hero h-[34rem] sm:h-[max(42rem,calc(100svh-7rem))] lg:h-[max(40rem,calc(100svh-7rem))]">{children}</PhotoWheel>;
}
