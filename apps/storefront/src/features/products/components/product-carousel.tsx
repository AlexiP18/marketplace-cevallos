'use client';

import {useTranslations} from 'next-intl';
import {ProductCard} from './product-card';
import {Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, useCarousel} from '@/components/ui/carousel';
import {FragmentOf, readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';
import type {ProductWhatsappContact} from '@/features/seller/workshops/contact';
import type {ProductCardWorkshop} from '@/features/seller/workshops/data';
import type {CardCampaign} from '@/features/campaigns/pricing';

interface ProductCarouselClientProps {
    title: string;
    products: Array<FragmentOf<typeof ProductCardFragment>>;
    preloadFirstProduct?: boolean;
    /** WhatsApp del taller por id de producto (ECOMM-72). */
    whatsapp?: Record<string, ProductWhatsappContact>;
    /** Taller de cada producto (ECOMM-117). */
    workshops?: Record<string, ProductCardWorkshop>;
    /** ECOMM-233: pares que se pueden comprar por producto, sin esperar en el servidor. */
    stock?: Promise<Record<string, number>>;
    /** ECOMM-235: campaña de temporada por slug del taller. */
    campaigns?: Record<string, CardCampaign>;
}

function ProductCarouselControls() {
    const {canScrollPrev, canScrollNext} = useCarousel();
    const t = useTranslations('Product');
    if (!canScrollPrev && !canScrollNext) return null;
    return <>
        <CarouselPrevious aria-label={t('previousProducts')} className="hidden md:flex md:-left-3 xl:-left-4"/>
        <CarouselNext aria-label={t('nextProducts')} className="hidden md:flex md:-right-3 xl:-right-4"/>
    </>;
}

export function ProductCarousel({title, products, preloadFirstProduct, whatsapp = {}, workshops = {}, stock, campaigns = {}}: ProductCarouselClientProps) {
    const contact = (product: FragmentOf<typeof ProductCardFragment>) => whatsapp[readFragment(ProductCardFragment, product).productId];
    const workshop = (product: FragmentOf<typeof ProductCardFragment>) => workshops[readFragment(ProductCardFragment, product).productId];
    const campaign = (product: FragmentOf<typeof ProductCardFragment>) => { const slug = workshop(product)?.workshopSlug; return slug ? campaigns[slug] ?? null : null; };
    return <section className="py-8 md:py-10">
        <div className="container mx-auto px-4">
            <h2 className="text-xl md:text-2xl font-semibold mb-5">{title}</h2>
            {products.length <= 2 ? <div className="grid grid-cols-2 gap-3 md:gap-5">
                {products.map((product, index) => <ProductCard key={readFragment(ProductCardFragment, product).productId}
                    product={product} horizontal preload={preloadFirstProduct && index === 0} whatsapp={contact(product)} workshop={workshop(product)} stock={stock} campaign={campaign(product)}/>)}
            </div> : <Carousel opts={{align: 'start', loop: false}} className="w-full">
                <CarouselContent className="-ml-2 md:-ml-4">
                    {products.map((product, index) => <CarouselItem key={readFragment(ProductCardFragment, product).productId}
                        className="pl-2 md:pl-4 basis-1/2 md:basis-1/3 xl:basis-1/4">
                        <ProductCard product={product} preload={preloadFirstProduct && index === 0} whatsapp={contact(product)} workshop={workshop(product)} stock={stock} campaign={campaign(product)}/>
                    </CarouselItem>)}
                </CarouselContent>
                <ProductCarouselControls/>
            </Carousel>}
        </div>
    </section>;
}
