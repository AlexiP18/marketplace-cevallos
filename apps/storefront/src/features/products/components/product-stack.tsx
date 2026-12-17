'use client';

import {useState, type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowDown, ArrowUp, Store} from 'lucide-react';
import {ProductImage} from '@/components/product-image';
import {Button} from '@/components/ui/button';
import {buttonVariants} from '@/components/ui/button-variants';
import {VerticalImageStack} from '@/components/ui/vertical-image-stack';
import {stepIndex} from '@/components/ui/vertical-image-stack-model.mjs';
import {Link} from '@/platform/i18n/navigation';
import {readFragment, type FragmentOf} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';
import {SaveProductButton} from '@/features/shopping/widgets';
import {ProductWhatsappButton} from '@/features/seller/workshops/product-whatsapp';
import type {ProductWhatsappContact} from '@/features/seller/workshops/contact';
import type {ProductCardWorkshop} from '@/features/seller/workshops/data';
import {ProductCardPrice} from './product-card-price';

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** Productos de la portada (ECOMM-215): la pila de fotos y, al lado, los datos del producto que está al frente. */
export function ProductStack({title, products, whatsapp, workshops, children}: {
    title: string;
    products: Array<FragmentOf<typeof ProductCardFragment>>;
    whatsapp: Record<string, ProductWhatsappContact>;
    workshops: Record<string, ProductCardWorkshop>;
    children?: ReactNode;
}) {
    const t = useTranslations('Product');
    const [index, setIndex] = useState(0);
    // Solo se anuncia después de un cambio: al cargar la página, el producto ya se lee en su lugar.
    const [moved, setMoved] = useState(false);
    const go = (next: number) => { setIndex(next); setMoved(true); };
    const items = products.map(item => readFragment(ProductCardFragment, item));
    const product = items[index];
    const workshop = workshops[product.productId];
    const position = {current: index + 1, total: items.length};

    return <section className="py-8 md:py-10" aria-labelledby="featured-products-title" data-product-stack>
        <div className="container mx-auto grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-4 px-4 md:grid-cols-2 md:grid-rows-[auto_1fr] lg:gap-x-12">
            <h2 id="featured-products-title" className="font-display text-2xl font-bold md:text-3xl">{title}</h2>
            <VerticalImageStack
                className="mx-auto h-[30rem] w-full max-w-md md:col-start-2 md:row-span-2 md:row-start-1 md:h-[36rem]"
                index={index}
                onIndexChange={go}
                dotsLabel={t('stack.choose')}
                overlay={<SaveProductButton key={product.productId} product={{id: product.productId, name: product.productName, slug: product.slug, image: product.productAsset?.preview}}/>}
                items={items.map((item, place) => ({
                    id: item.productId,
                    label: t('stack.show', {name: item.productName}),
                    content: <Link href={`/product/${item.slug}`} tabIndex={-1} draggable={false} className="absolute inset-0">
                        {item.productAsset
                            ? <ProductImage src={item.productAsset.preview} alt="" fill draggable={false} preload={place === 0} sizes="320px" className="object-contain p-5"/>
                            : <span className="grid size-full place-items-center text-sm text-slate-600">{t('noImage')}</span>}
                    </Link>,
                }))}
            />
            <div className="flex min-w-0 flex-col md:pt-8">
                <div className="flex items-center gap-3">
                    <p className="flex shrink-0 items-baseline gap-1.5 whitespace-nowrap tabular-nums" aria-hidden="true">
                        <span className="font-display text-3xl font-light">{twoDigits(position.current)}</span>
                        <span className="text-sm text-muted-foreground">/ {twoDigits(position.total)}</span>
                    </p>
                    <div className="flex gap-2">
                        <Button type="button" variant="outline" size="icon" aria-label={t('stack.previous')} onClick={() => go(stepIndex(index, -1, items.length))}><ArrowUp aria-hidden="true"/></Button>
                        <Button type="button" variant="outline" size="icon" aria-label={t('stack.next')} onClick={() => go(stepIndex(index, 1, items.length))}><ArrowDown aria-hidden="true"/></Button>
                    </div>
                    <p className="min-w-0 text-xs text-muted-foreground">{t('stack.hint')}</p>
                </div>
                <p className="sr-only" role="status">{moved ? t('stack.position', {...position, name: product.productName}) : ''}</p>
                {/* En una columna, altura reservada para un nombre de dos líneas: al cambiar de producto, la página no se mueve. */}
                <div className="mt-5 min-h-44 md:min-h-0"><div className="min-h-11">
                    {workshop && <Link href={`/workshops/${workshop.workshopSlug}`} className="inline-flex min-h-11 max-w-full items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary">
                        <Store className="size-4 shrink-0" aria-hidden="true"/>
                        <span className="truncate">{workshop.workshopName}</span>
                        <span className="sr-only">{t('workshopLink')}</span>
                    </Link>}
                </div>
                <h3 className="line-clamp-2 font-display text-3xl font-extrabold leading-tight tracking-tight break-words lg:text-4xl xl:text-5xl xl:leading-tight">{product.productName}</h3>
                <p className="mt-3 min-h-9 text-2xl font-semibold tracking-tight tabular-nums"><ProductCardPrice product={product}/></p></div>
                <div className="mt-5 flex min-h-25 flex-wrap content-start items-center gap-3 sm:max-md:min-h-11 lg:min-h-11">
                    <Link href={`/product/${product.slug}`} className={buttonVariants({size: 'lg', className: 'w-full px-5 sm:w-auto'})}>{t('viewDetails')}</Link>
                    <ProductWhatsappButton contact={whatsapp[product.productId]} productName={product.productName} productSlug={product.slug} className="min-h-11 sm:w-auto sm:px-5"/>
                </div>
                {children}
            </div>
        </div>
    </section>;
}
