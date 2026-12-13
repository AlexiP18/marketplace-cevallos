import { useEffect, useRef, useState } from 'react';
import { positionText, type ShelfPosition } from '../shelf-layout';
import { PairScanner } from './pair-operations';
import { receiptsQuery, useWarehouseQuery, type ReceptionStock, type Shelf } from './warehouse-queries';

/**
 * ECOMM-211: «Ubicar cajas escaneando» dentro del detalle de la percha, para el nivel y la columna elegidos en el
 * diagrama. Al elegir otro cuadro, las siguientes cajas van a ese lugar y las lecturas anteriores quedan a la vista.
 * ECOMM-212: va en la columna izquierda, siempre visible: sin cuadro elegido dice qué hacer.
 */
export function ShelfPositionPlacement({ shelf, position }: { shelf: Shelf; position: ShelfPosition | null }) {
    const section = useRef<HTMLElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const [code, setCode] = useState('');
    const { data } = useWarehouseQuery<{ warehouseReceipts: { inReception: ReceptionStock[] } }>('warehouse-receipts', receiptsQuery);
    const waiting = data?.warehouseReceipts.inReception.reduce((sum, row) => sum + row.count, 0);
    useEffect(() => {
        if (!position) return;
        section.current?.scrollIntoView({ block: 'nearest' });
        // Con pistola o teclado, el campo queda listo. En el celular no: se abriría el teclado sobre el diagrama.
        if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true });
    }, [position?.level, position?.column]);

    return <section ref={section} aria-labelledby="shelf-placement-title" className={`space-y-3 rounded-md border p-4 ${position ? 'border-primary/50 bg-primary/5' : 'border-dashed'}`} data-shelf-placement>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 id="shelf-placement-title" className="text-base font-semibold">Ubicar cajas escaneando{position ? ` en ${positionText(position)}` : ''}</h3>
            {waiting !== undefined && <p className="text-sm text-muted-foreground" aria-live="polite">{waiting === 0 ? 'No quedan cajas en recepción' : waiting === 1 ? '1 caja espera en recepción' : `${waiting} cajas esperan en recepción`}</p>}
        </div>
        {!shelf.active ? <p className="text-sm">Esta percha está inactiva y no recibe cajas.</p> : <>
            {!position && <p className="text-sm">Pulsa un cuadro del diagrama para elegir dónde van las cajas.</p>}
            {/* Sigue montado al soltar el cuadro para conservar las últimas lecturas. */}
            <div hidden={!position}><PairScanner id="shelf-placement-code" label="Etiqueta de cada caja" target={position ? { shelf: shelf.scanCode, level: position.level, column: position.column } : null} value={code} onChange={setCode} inputRef={input} /></div>
        </>}
    </section>;
}
