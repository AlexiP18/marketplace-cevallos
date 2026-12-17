import { useEffect, useRef, useState } from 'react';
import { positionText, type ShelfPosition } from '../shelf-layout';
import { PairScanner } from './pair-operations';
import type { PlacementQueue } from './placement-save';
import { receiptsQuery, useWarehouseQuery, type ReceptionStock, type Shelf } from './warehouse-queries';

/**
 * ECOMM-211: «Ubicar cajas escaneando» dentro del detalle de la percha, para el nivel y la columna elegidos en el
 * diagrama. Al elegir otro cuadro, las siguientes cajas van a ese lugar y las lecturas anteriores quedan a la vista.
 * ECOMM-212: va en la columna izquierda, siempre visible: sin cuadro elegido dice qué hacer. ECOMM-214: debajo de los
 * datos de la percha; las cajas leídas esperan en la barra de guardar del modal.
 */
export function ShelfPositionPlacement({ shelf, position, queue }: { shelf: Shelf; position: ShelfPosition | null; queue: PlacementQueue }) {
    const section = useRef<HTMLElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const [code, setCode] = useState('');
    const { data } = useWarehouseQuery<{ warehouseReceipts: { inReception: ReceptionStock[] } }>('warehouse-receipts', receiptsQuery);
    const waiting = data?.warehouseReceipts.inReception.reduce((sum, row) => sum + row.count, 0);
    useEffect(() => {
        if (!position) return;
        // ECOMM-217: en pantallas anchas el lector está al lado del diagrama; desplazar escondería los productos del lugar.
        if (!window.matchMedia('(min-width: 64rem)').matches) section.current?.scrollIntoView({ block: 'nearest' });
        // Con pistola o teclado, el campo queda listo. En el celular no: se abriría el teclado sobre el diagrama.
        if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true });
        // Cada pulsación trae una posición nueva: al pulsar el mismo cuadro, la pistola vuelve a su campo.
    }, [position]);

    return <section ref={section} aria-labelledby="shelf-placement-title" className={`space-y-3 rounded-md border p-4 ${position ? 'border-primary/50 bg-primary/5' : 'border-dashed'}`} data-shelf-placement>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 id="shelf-placement-title" className="text-base font-semibold">Ubicar cajas escaneando{position ? ` en ${positionText(position)}` : ''}</h3>
            {waiting !== undefined && <p className="text-sm text-muted-foreground" aria-live="polite">{waiting === 0 ? 'No quedan cajas en recepción' : waiting === 1 ? '1 caja espera en recepción' : `${waiting} cajas esperan en recepción`}</p>}
        </div>
        {!shelf.active ? <p className="text-sm">Esta percha está inactiva y no recibe cajas.</p> : <>
            {!position && <p className="text-sm">Pulsa un cuadro del diagrama para elegir dónde van las cajas.</p>}
            <div hidden={!position}><PairScanner id="shelf-placement-code" queue={queue} label="Etiqueta de cada caja" target={position ? { shelf: shelf.scanCode, shelfCode: shelf.code, level: position.level, column: position.column } : null} value={code} onChange={setCode} inputRef={input} /></div>
        </>}
    </section>;
}
