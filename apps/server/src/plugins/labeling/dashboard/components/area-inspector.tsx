import type { barcodeFit, barcodeShares } from '../../shared/barcode-size';
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@vendure/dashboard';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { RefObject } from 'react';
import { isImageField, validLabelLink, type LabelField } from '../../shared/label-fields';
import {
    areaLabel,
    FIELDS,
    isTextArea,
    type AreaStyle,
    type BorderStyle,
    type ColorShape,
    type GridArea,
    type Rotation,
} from '../labeling-model';
import { textSizeWithin } from '../area-layout';

export function AreaInspector({
    areaPanel,
    selectedArea,
    areaTab,
    setAreaTab,
    selectedTextSizing,
    replaceImageInput,
    onReplaceSelectedImage,
    onUpdateSelectedArea,
    onRemoveSelectedArea,
    onMoveSelectedArea,
    barcodeSize = null,
    onGrowBarcode,
}: {
    areaPanel: RefObject<HTMLDivElement | null>;
    selectedArea: GridArea;
    areaTab: 'area' | 'variable' | 'texto';
    setAreaTab: (tab: 'area' | 'variable' | 'texto') => void;
    selectedTextSizing: { maxMm: number; automaticMm: number } | null;
    replaceImageInput: RefObject<HTMLInputElement | null>;
    onReplaceSelectedImage: (file?: File) => void;
    onUpdateSelectedArea: (update: Partial<AreaStyle> & { text?: string; image?: string; field?: LabelField; link?: string }) => void;
    onRemoveSelectedArea: () => void;
    /** ECOMM-206: mueve el área una celda; alternativa al arrastre con el mouse. */
    onMoveSelectedArea: (columns: number, rows: number) => void;
    /** ECOMM-208 y ECOMM-217: el código de barras del área elegida en la hoja sugerida, y qué parte de la etiqueta ocupa. */
    barcodeSize?: { size: ReturnType<typeof barcodeFit>; share: ReturnType<typeof barcodeShares> } | null;
    /** ECOMM-217: agranda el área hasta el mínimo legible. */
    onGrowBarcode?: () => void;
}) {
    const measure = (value: number) => new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 }).format(value);
    // ECOMM-206: el tamaño de texto no pasa del que entra en el área; un valor guardado mayor se avisa.
    const maxTextMm = selectedTextSizing?.maxMm ?? 30;
    const textTooBig = selectedArea.textSizeMm !== null && selectedArea.textSizeMm > maxTextMm;
    return (
        <div ref={areaPanel} className="scroll-mt-4 rounded-md border p-4 text-sm" data-area-panel>
            <div className="font-medium">{areaLabel(selectedArea)}</div>
            <p className="text-xs text-muted-foreground">
                Columnas {selectedArea.fromColumn + 1} a {selectedArea.toColumn + 1} · filas {selectedArea.fromRow + 1} a {selectedArea.toRow + 1}
            </p>
            {barcodeSize && <div role={barcodeSize.size.readable ? 'status' : 'alert'} data-barcode-size className={`mt-2 space-y-1 rounded-md border px-3 py-2 text-xs ${barcodeSize.size.readable ? 'border-border bg-muted/40 text-muted-foreground' : 'border-destructive/50 bg-destructive/10 text-destructive'}`}>
                <p><strong className="font-medium">{barcodeSize.size.readable ? 'Lo lee una pistola 1D.' : 'Muy chico para una pistola 1D.'}</strong> Ocupa el {barcodeSize.share.width} % del ancho y el {barcodeSize.share.height} % del alto de la etiqueta; el mínimo es {barcodeSize.share.minWidth} % y {barcodeSize.share.minHeight} %.</p>
                {barcodeSize.size.readable
                    ? <p>En una hoja A4 de {barcodeSize.share.columns} × {barcodeSize.share.rows} mide {measure(barcodeSize.size.width)} × {measure(barcodeSize.size.height)} mm. Al imprimir cambia con la hoja, sin bajar del mínimo legible.</p>
                    : onGrowBarcode && <Button type="button" size="sm" variant="outline" className="text-foreground" onClick={onGrowBarcode}>Agrandar al mínimo</Button>}
            </div>}
            <Tabs
                key={`${selectedArea.id}-${isTextArea(selectedArea)}`}
                value={areaTab === 'texto' && !isTextArea(selectedArea) ? 'area' : areaTab}
                onValueChange={value => setAreaTab(value as 'area' | 'variable' | 'texto')}
                className="mt-3"
            >
                <TabsList className={`grid w-full ${isTextArea(selectedArea) ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    <TabsTrigger value="area">Área</TabsTrigger>
                    <TabsTrigger value="variable">Variable</TabsTrigger>
                    {isTextArea(selectedArea) && <TabsTrigger value="texto">Texto</TabsTrigger>}
                </TabsList>
                <TabsContent value="area" className="mt-3 space-y-3">
                    <div data-area-move>
                        <p className="text-xs">Posición</p>
                        <p className="text-xs text-muted-foreground">Arrastra el área en el lienzo o muévela una celda con estos botones.</p>
                        <div className="mt-1 grid grid-cols-4 gap-1">
                            {([[-1, 0, 'Mover a la izquierda', ArrowLeft], [0, -1, 'Mover arriba', ArrowUp], [0, 1, 'Mover abajo', ArrowDown], [1, 0, 'Mover a la derecha', ArrowRight]] as const).map(([columns, rows, label, Icon]) => (
                                <Button key={label} type="button" size="sm" variant="outline" aria-label={label} title={`${label} (Alt + flecha)`} onClick={() => onMoveSelectedArea(columns, rows)}>
                                    <Icon className="size-4" aria-hidden="true" />
                                </Button>
                            ))}
                        </div>
                    </div>
                    <label className="block text-xs">
                        Margen exterior (unidades)
                        <input
                            type="number"
                            min="0"
                            max="10"
                            step="0.5"
                            value={selectedArea.marginMm}
                            onChange={event => onUpdateSelectedArea({ marginMm: Math.max(0, Math.min(10, Number(event.target.value) || 0)) })}
                            className="mt-1 h-9 w-full rounded-md border px-2"
                        />
                    </label>
                    <label className="block text-xs">
                        Padding interior (unidades)
                        <input
                            type="number"
                            min="0"
                            max="10"
                            step="0.5"
                            value={selectedArea.paddingMm}
                            onChange={event => onUpdateSelectedArea({ paddingMm: Math.max(0, Math.min(10, Number(event.target.value) || 0)) })}
                            className="mt-1 h-9 w-full rounded-md border px-2"
                        />
                    </label>
                    <label className="block text-xs">
                        Fondo del área
                        <input
                            type="color"
                            value={selectedArea.backgroundColor}
                            onChange={event => onUpdateSelectedArea({ backgroundColor: event.target.value })}
                            className="mt-1 h-9 w-full rounded-md border p-1"
                        />
                    </label>
                    <label className="block text-xs">
                        Color del borde
                        <input
                            type="color"
                            value={selectedArea.borderColor}
                            onChange={event => onUpdateSelectedArea({ borderColor: event.target.value })}
                            className="mt-1 h-9 w-full rounded-md border p-1"
                        />
                    </label>
                    <label className="block text-xs">
                        Grosor del borde (unidades)
                        <input
                            type="number"
                            min="0"
                            max="5"
                            step="0.1"
                            value={selectedArea.borderWidthMm}
                            onChange={event => onUpdateSelectedArea({ borderWidthMm: Math.max(0, Math.min(5, Number(event.target.value) || 0)) })}
                            className="mt-1 h-9 w-full rounded-md border px-2"
                        />
                    </label>
                    <label className="block text-xs">
                        Estilo del borde
                        <select
                            value={selectedArea.borderStyle}
                            onChange={event => onUpdateSelectedArea({ borderStyle: event.target.value as BorderStyle })}
                            className="mt-1 h-9 w-full rounded-md border bg-background px-2"
                        >
                            <option value="solid">Sólido</option>
                            <option value="dashed">Discontinuo</option>
                            <option value="dotted">Punteado</option>
                            <option value="none">Sin borde</option>
                        </select>
                    </label>
                    <Button variant="destructive" size="sm" type="button" onClick={onRemoveSelectedArea}>
                        Quitar área
                    </Button>
                </TabsContent>
                <TabsContent value="variable" className="mt-3 space-y-3">
                    {selectedArea.kind === 'field' && (
                        <label className="block text-xs">
                            Variable
                            <select
                                value={selectedArea.field}
                                onChange={event => onUpdateSelectedArea({ field: event.target.value as LabelField })}
                                className="mt-1 h-9 w-full rounded-md border bg-background px-2"
                            >
                                {FIELDS.map(field => <option key={field.key} value={field.key}>{field.label}</option>)}
                            </select>
                        </label>
                    )}
                    {selectedArea.kind === 'field' && selectedArea.field === 'qrLink' && (
                        <label className="block text-xs">
                            Enlace del QR
                            <input
                                type="url"
                                inputMode="url"
                                placeholder="https://…"
                                value={selectedArea.link ?? ''}
                                maxLength={300}
                                onChange={event => onUpdateSelectedArea({ link: event.target.value })}
                                aria-invalid={!validLabelLink(selectedArea.link)}
                                className="mt-1 h-9 w-full rounded-md border px-2"
                            />
                            {!validLabelLink(selectedArea.link) && (
                                <span className="mt-1 block text-destructive">Escribe una dirección que empiece con https://.</span>
                            )}
                        </label>
                    )}
                    {selectedArea.kind === 'text' && (
                        <p className="text-xs text-muted-foreground">Texto fijo · edita su contenido y estilo en la pestaña Texto.</p>
                    )}
                    {selectedArea.kind === 'image' && (
                        <div className="space-y-2">
                            <p className="text-xs">Imagen fija</p>
                            <Button type="button" size="sm" variant="outline" onClick={() => replaceImageInput.current?.click()}>
                                Cambiar imagen
                            </Button>
                            <input
                                ref={replaceImageInput}
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={event => {
                                    onReplaceSelectedImage(event.target.files?.[0]);
                                    event.target.value = '';
                                }}
                            />
                        </div>
                    )}
                    <div>
                        <p className="text-xs">Orientación · {selectedArea.rotation}°</p>
                        <div className="mt-1 grid grid-cols-2 gap-2">
                            <Button type="button" size="sm" variant="outline" onClick={() => onUpdateSelectedArea({ rotation: ((selectedArea.rotation + 270) % 360) as Rotation })}>
                                ↶ Antihorario
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={() => onUpdateSelectedArea({ rotation: ((selectedArea.rotation + 90) % 360) as Rotation })}>
                                ↷ Horario
                            </Button>
                        </div>
                    </div>
                    <div>
                        <p className="text-xs">Alineación horizontal</p>
                        <div className="mt-1 grid grid-cols-3 gap-1">
                            {([['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha']] as const).map(([value, label]) => (
                                <Button
                                    key={value}
                                    type="button"
                                    size="sm"
                                    variant={selectedArea.horizontalAlign === value ? 'default' : 'outline'}
                                    aria-pressed={selectedArea.horizontalAlign === value}
                                    onClick={() => onUpdateSelectedArea({ horizontalAlign: value })}
                                    className="px-1 text-xs"
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                    </div>
                    <div>
                        <p className="text-xs">Alineación vertical</p>
                        <div className="mt-1 grid grid-cols-3 gap-1">
                            {([['top', 'Arriba'], ['middle', 'Centro'], ['bottom', 'Abajo']] as const).map(([value, label]) => (
                                <Button
                                    key={value}
                                    type="button"
                                    size="sm"
                                    variant={selectedArea.verticalAlign === value ? 'default' : 'outline'}
                                    aria-pressed={selectedArea.verticalAlign === value}
                                    onClick={() => onUpdateSelectedArea({ verticalAlign: value })}
                                    className="px-1 text-xs"
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>
                    </div>
                    {selectedArea.kind === 'field' && selectedArea.field === 'color' && (
                        <label className="block text-xs">
                            Forma de la muestra
                            <select
                                value={selectedArea.colorShape}
                                onChange={event => onUpdateSelectedArea({ colorShape: event.target.value as ColorShape })}
                                className="mt-1 h-9 w-full rounded-md border bg-background px-2"
                            >
                                <option value="circle">Círculo</option>
                                <option value="square">Cuadrado</option>
                                <option value="star">Estrella</option>
                                <option value="heart">Corazón</option>
                            </select>
                        </label>
                    )}
                    {(selectedArea.kind === 'image' || (selectedArea.kind === 'field' && (isImageField(selectedArea.field) || selectedArea.field === 'color'))) && (
                        <label className="block text-xs">
                            Escala de contenido (%)
                            <input
                                type="number"
                                min="25"
                                max={selectedArea.kind === 'field' && (selectedArea.field === 'barcode' || selectedArea.field.startsWith('qr')) ? 100 : 200}
                                step="5"
                                value={selectedArea.contentScale}
                                onChange={event =>
                                    onUpdateSelectedArea({
                                        contentScale: Math.max(
                                            25,
                                            Math.min(
                                                selectedArea.kind === 'field' && (selectedArea.field === 'barcode' || selectedArea.field.startsWith('qr')) ? 100 : 200,
                                                Number(event.target.value) || 25,
                                            ),
                                        ),
                                    })
                                }
                                className="mt-1 h-9 w-full rounded-md border px-2"
                            />
                            {barcodeSize?.size.readable && <span className="mt-1 block text-muted-foreground">{barcodeSize.size.minScale < 100 ? `Por debajo de ${barcodeSize.size.minScale} % no se achica más: es el mínimo legible.` : 'Está en el mínimo legible: no se achica más.'}</span>}
                        </label>
                    )}
                </TabsContent>
                <TabsContent value="texto" className="mt-3 space-y-3">
                    {selectedArea.kind === 'text' && (
                        <label className="block text-xs">
                            Texto fijo
                            <input
                                value={selectedArea.text}
                                onChange={event => onUpdateSelectedArea({ text: event.target.value })}
                                maxLength={200}
                                className="mt-1 h-9 w-full rounded-md border px-2"
                            />
                        </label>
                    )}
                    {isTextArea(selectedArea) && (
                        <>
                            <label className="block text-xs">
                                Fuente
                                <select
                                    value={selectedArea.fontFamily}
                                    onChange={event => onUpdateSelectedArea({ fontFamily: event.target.value })}
                                    className="mt-1 h-9 w-full rounded-md border bg-background px-2"
                                >
                                    <option>Arial</option>
                                    <option>Verdana</option>
                                    <option>Georgia</option>
                                    <option>Courier New</option>
                                </select>
                            </label>
                            <label className="block text-xs">
                                Tamaño de texto (unidades)
                                <input
                                    type="number"
                                    min="0.5"
                                    max={maxTextMm}
                                    step="0.5"
                                    value={selectedArea.textSizeMm ?? selectedTextSizing?.automaticMm ?? 0.5}
                                    onChange={event =>
                                        onUpdateSelectedArea({
                                            textSizeMm: event.target.value === '' ? null : textSizeWithin(Number(event.target.value) || 0.5, maxTextMm),
                                        })
                                    }
                                    aria-describedby="area-text-size-max"
                                    aria-invalid={textTooBig || undefined}
                                    className={`mt-1 h-9 w-full rounded-md border px-2 ${textTooBig ? 'border-destructive' : ''}`}
                                    data-text-size
                                />
                            </label>
                            {textTooBig && (
                                <div role="status" className="space-y-1 rounded-md border border-destructive/50 bg-destructive/10 p-2 text-xs">
                                    <p>Este tamaño no entra en el área: el texto se cortaría. El máximo es {maxTextMm} unidades.</p>
                                    <Button type="button" size="sm" variant="outline" onClick={() => onUpdateSelectedArea({ textSizeMm: maxTextMm })}>Ajustar al máximo</Button>
                                </div>
                            )}
                            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                <span id="area-text-size-max">Máximo para esta área: {maxTextMm} unidades</span>
                                <Button type="button" size="sm" variant={selectedArea.textSizeMm === null ? 'secondary' : 'outline'} onClick={() => onUpdateSelectedArea({ textSizeMm: null })}>
                                    Automático
                                </Button>
                            </div>
                            <label className="block text-xs">
                                Color de texto
                                <input
                                    type="color"
                                    value={selectedArea.textColor}
                                    onChange={event => onUpdateSelectedArea({ textColor: event.target.value })}
                                    className="mt-1 h-9 w-full rounded-md border p-1"
                                />
                            </label>
                            <div className="flex gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={selectedArea.fontWeight === 'bold' ? 'default' : 'outline'}
                                    onClick={() => onUpdateSelectedArea({ fontWeight: selectedArea.fontWeight === 'bold' ? 'normal' : 'bold' })}
                                >
                                    Negrita
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={selectedArea.fontStyle === 'italic' ? 'default' : 'outline'}
                                    onClick={() => onUpdateSelectedArea({ fontStyle: selectedArea.fontStyle === 'italic' ? 'normal' : 'italic' })}
                                >
                                    Cursiva
                                </Button>
                            </div>
                        </>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}
