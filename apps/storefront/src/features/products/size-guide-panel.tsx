'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {Ruler, Info} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {FootMeasureDialog} from './foot-measure-dialog';
import type {ProductSizeChart} from './size-guide';
import type {ProductWhatsappContact} from '@/features/seller/workshops/contact';

/**
 * Recordatorio y ayuda para elegir el número (ECOMM-73). Cada taller usa su propia horma: se recomienda medir el pie
 * y comparar con la tabla del taller. El modal recomienda con la tabla completa (20 al 45 en la de referencia) e indica
 * si el producto tiene ese número (`availableSizes`) y si está agotado en la combinación elegida (`soldOutSizes`).
 * ECOMM-170: la tabla de tallas solo se consulta dentro de ese modal; el bloque ya no repite el botón «Ver tabla».
 */
export function SizeGuidePanel({chart, availableSizes, soldOutSizes = [], onPick, whatsapp = null, productName}: {
    chart: ProductSizeChart | null;
    /** WhatsApp del taller para preguntar por otros números (ECOMM-153). */
    whatsapp?: ProductWhatsappContact | null;
    productName?: string;
    availableSizes: string[];
    soldOutSizes?: string[];
    onPick?: (size: string) => void;
}) {
    const t = useTranslations('Product');
    const [open, setOpen] = useState(false);

    return <div className="space-y-3 rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100">
        <p className="flex gap-2">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>
            <span>{t('sizeGuideReminder')}</span>
        </p>
        <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}><Ruler className="size-4" aria-hidden="true"/>{t('measureFoot')}</Button>
        </div>
        {!chart && <p className="text-xs">{t('sizeChartMissing')}</p>}
        {chart?.isReference && <p className="text-xs">{t('sizeChartReferenceNote', {workshop: chart.workshopName})}</p>}

        <FootMeasureDialog open={open} onOpenChange={setOpen} sizes={chart?.sizes ?? []}
                           source={chart && !chart.isReference ? {kind: 'workshop', workshopName: chart.workshopName} : {kind: 'reference'}}
                           availableSizes={[...availableSizes].sort((a, b) => Number(a) - Number(b))} soldOutSizes={soldOutSizes} onPick={onPick}
                           whatsapp={whatsapp} productName={productName}/>
    </div>;
}
