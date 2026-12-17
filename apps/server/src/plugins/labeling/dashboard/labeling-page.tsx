import { generateWorkerFile, type WorkerFileProgress } from '../../shared/dashboard/file-jobs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger, api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Switch, Tabs, TabsContent, TabsList, TabsTrigger, toast, useChannel, usePermissions, useQuery, useQueryClient } from '@vendure/dashboard';
import { Link, useNavigate } from '@tanstack/react-router';
import { readReprintMode } from '../shared/receipt-reprint';
import { Download, ImageIcon, Maximize, Minus, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Pencil, Plus, Printer, Redo2, Shapes, Trash2, Type, Undo2, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import QRCode from 'qrcode';
import { QR_PREVIEW } from '../shared/label-symbols';
import { TemplateStrip } from './template-strip';
import { templateVariables } from './template-variables';
import { barcodeAreas, barcodeInLabel, barcodeSheetError, barcodeSheetLimits, barcodeShares, barcodeSizeError, fitSheet, labelSizeText, minimumLabelSize, sizeText } from '../shared/barcode-size';
import { recommendedSheetGrid, suggestedLabelSize } from '../shared/sheet-layout';
import { BARCODE_FIELD, BARCODE_REQUIRED_MESSAGE, FIELD_LABELS, isImageField, LABEL_FIELD_GROUPS, LABEL_FIELDS, missingBusinessData, PICKING_QR_FIELD, PICKING_QR_REQUIRED_MESSAGE, validLabelLink, type LabelField } from '../shared/label-fields';
import { areaContentBox, cellsSize, DEFAULT_CELL_MM, GRID_DENSITIES, labelColors, labelGrid, labelFields, labelSheetMetrics, renderLabel, type LabelSheetLayout, type LabelTemplateDraft, type LabelPdfSummary, type LabelVariant } from './label-renderer';
import { ACTION_TOAST_MS, useActionToast } from '../../shared/dashboard/action-toast';
import { automaticRotation, DENSITY_NAMES, LABEL_HEIGHT_RANGE, LABEL_SIZE_PRESETS, LABEL_WIDTH_RANGE, MAX_GRID_CELLS, moveArea, resizedGrid, unitsText as units, readableBarcodeBounds, sameBounds, type AreaBounds } from './area-layout';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { AreaInspector } from './components/area-inspector';
import { LabelBatchGenerator } from './components/label-batch-generator';
import { SelectedSpacing } from './components/selected-spacing';
import { exampleVariant as buildExample, missingExample } from './label-example';
import { createHistory, recordHistory, redoHistory, undoHistory } from './label-history';
import {
    contains,
    createDesign,
    DEFAULT_AREA_STYLE,
    deleteTemplateMutation,
    FIELDS,
    fetchSampleVariant,
    fetchVariants,
    fetchWarehouseBusiness,
    gridAreasFromDesign,
    iconImage,
    INITIAL_SHEET_LAYOUT,
    isTextArea,
    LABEL_ICONS,
    logoNotice,
    overlaps,
    readOnlyReception,
    readReceiptOrder,
    readReceiptReprints,
    reprintVariantQuery,
    batchPrintsQuery,
    confirmLabelsMutation,
    previousPrintsText,
    printRounds,
    type BatchPrint,
    type ReceiptReprint,
    productsQuery,
    range,
    safeBoxBarcode,
    saveTemplateMutation,
    SCALE,
    templatesQuery,
    textSizing,
    type AreaStyle,
    type GridArea,
    type GridPoint,
    type NewArea,
    type ProductChoice,
    type SavedTemplate,
} from './labeling-model';

/** ECOMM-179: generar etiquetas sin haber elegido una plantilla (antes decía «Asigna al menos una variable en la cuadrícula»). */
export const NO_TEMPLATE_MESSAGE = 'Elige una plantilla en «Plantillas» para generar las etiquetas, o crea una con «Nueva».';
/** ECOMM-179: zoom del lienzo, en % de la etiqueta entera a la vista. */
const ZOOM_MIN = 50;
const ZOOM_MAX = 400;
const ZOOM_STEP = 25;
/** ECOMM-199: paso del zoom con la rueda del mouse y desplazamiento acumulado que lo dispara. */
const WHEEL_ZOOM_STEP = 10;
const WHEEL_THRESHOLD = 40;
/** Cambios seguidos dentro de este tiempo se deshacen como uno solo. */
const HISTORY_MERGE_MS = 500;
/** ECOMM-206: celdas que avanza el área elegida con Alt + cada flecha. */
const ARROW_STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
type Snapshot = { areas: GridArea[]; widthMm: number; heightMm: number; labelMargin: number; cutMarks: boolean; gridDensity: number; cellWidthMm: number; cellHeightMm: number };


/** Revisión del 2026-12-04: oculta o muestra una columna lateral del editor (solo en pantallas anchas). */
function ColumnToggle({ side, collapsed, controls, label, onToggle }: { side: 'left' | 'right'; collapsed: boolean; controls: string; label: string; onToggle: () => void }) {
    const Icon = side === 'left' ? (collapsed ? PanelLeftOpen : PanelLeftClose) : (collapsed ? PanelRightOpen : PanelRightClose);
    const text = `${collapsed ? 'Mostrar' : 'Ocultar'} ${label}`;
    return <Button type="button" size="icon" variant="ghost" className="hidden size-8 shrink-0 lg:inline-flex" aria-expanded={!collapsed} aria-controls={controls} aria-label={text} title={text} onClick={onToggle} data-column-toggle={side}>
        <Icon className="size-4" aria-hidden="true" />
    </Button>;
}

export function LabelingPage() {
    const { activeChannel } = useChannel();
    const imageInput = useRef<HTMLInputElement>(null);
    const replaceImageInput = useRef<HTMLInputElement>(null);
    const labelCanvas = useRef<HTMLDivElement>(null);
    const gridRef = useRef<HTMLDivElement>(null);
    const areaPanel = useRef<HTMLDivElement>(null);
    const [activeCell, setActiveCell] = useState<GridPoint>({ column: 0, row: 0 });
    const [areaTab, setAreaTab] = useState<'area' | 'variable' | 'texto'>('area');
    // Revisión del 2026-12-04: la columna izquierda va en dos pestañas (Propiedades y Variables) y las variables en
    // acordeones; las columnas laterales se pueden ocultar para dar ancho al lienzo; el aviso del QR aparece al guardar.
    const [leftTab, setLeftTab] = useState<'PROPERTIES' | 'VARIABLES'>('PROPERTIES');
    const [variableGroups, setVariableGroups] = useState<string[]>(['PRODUCT']);
    const [leftCollapsed, setLeftCollapsed] = useState(false);
    const [rightCollapsed, setRightCollapsed] = useState(false);
    const [iconColor, setIconColor] = useState('#111827');
    const [pdfProgress, setPdfProgress] = useState<WorkerFileProgress | null>(null);
    const [labelCanvasWidth, setLabelCanvasWidth] = useState(0);
    const [renderedLabel, setRenderedLabel] = useState<string | null>(null);
    const [qrPreview, setQrPreview] = useState('');
    const [templateId, setTemplateId] = useState('');
    const [name, setName] = useState('Etiqueta de calzado');
    const [widthMm, setWidthMm] = useState(70);
    const [heightMm, setHeightMm] = useState(40);
    const [labelMargin, setLabelMargin] = useState(0);
    const [cutMarks, setCutMarks] = useState(false);
    const [gridDensity, setGridDensity] = useState(1);
    // ECOMM-236: celda en densidad normal. El ancho y el alto deciden cuántas celdas entran; la celda no se estira.
    const [cellWidthMm, setCellWidthMm] = useState(DEFAULT_CELL_MM);
    const [cellHeightMm, setCellHeightMm] = useState(DEFAULT_CELL_MM);
    const [sizeDraft, setSizeDraft] = useState<{ width: string; height: string } | null>(null);
    const [sizeNotice, setSizeNotice] = useState('');
    const [areas, setAreas] = useState<GridArea[]>([]);
    const [selectionStart, setSelectionStart] = useState<GridPoint | null>(null);
    const [selectionEnd, setSelectionEnd] = useState<GridPoint | null>(null);
    const [dragging, setDragging] = useState(false);
    // ECOMM-206: un área se arrastra a otro lugar del lienzo. `moving` guarda dónde estaba y la celda donde se presionó.
    const moving = useRef<{ id: string; origin: GridPoint; start: AreaBounds } | null>(null);
    const [movingId, setMovingId] = useState('');
    const [moveNotice, setMoveNotice] = useState('');
    const [selectedAreaId, setSelectedAreaId] = useState('');
    const client = useQueryClient();
    const [productId, setProductId] = useState('');
    const [logoSellerId, setLogoSellerId] = useState('');
    const [selectedProduct, setSelectedProduct] = useState<ProductChoice | null>(null);
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const [labelsPerPair, setLabelsPerPair] = useState(1);
    const [sheetLayout, setSheetLayout] = useState<LabelSheetLayout>(INITIAL_SHEET_LAYOUT);
    // ECOMM-179: la hoja que se edita en la vista previa; el PDF se genera con `sheetLayout` al pulsar «Aplicar cambios».
    const [sheetEdit, setSheetEdit] = useState<LabelSheetLayout>(INITIAL_SHEET_LAYOUT);
    // ECOMM-179: zoom del lienzo (100 % = la etiqueta entera a la vista) y medida del área donde se muestra.
    const [zoom, setZoom] = useState(100);
    const [viewport, setViewport] = useState({ width: 0, height: 0 });
    const [viewportElement, setViewportElement] = useState<HTMLDivElement | null>(null);
    const [previewRequest, setPreviewRequest] = useState<{ draft: LabelTemplateDraft; items: Array<{ variant: LabelVariant; quantity: number }>; reprintBatch?: string; reprintBatches?: Array<{ variantId: string; batch: string }>; onlyReception?: boolean; reprint?: boolean } | null>(null);
    // ECOMM-200: al llegar desde un ingreso de Recepción se imprimen los QR ya emitidos de sus pares, no códigos nuevos.
    // ECOMM-205: uno o varios ingresos (la tabla de combinaciones envía todos los de un producto).
    const [reprints, setReprints] = useState<ReceiptReprint[]>(() => readReceiptReprints(window.location.search));
    const reprint = reprints[0] ?? null;
    const [onlyReception] = useState(() => readOnlyReception(window.location.search));
    // ECOMM-221: la orden de ingreso de la que vienen las cajas, para volver a ella.
    const [orderId] = useState(() => readReceiptOrder(window.location.search));
    // ECOMM-223: lo ya impreso solo lo reimprime el administrador; sin `reimprimir=1` salen las cajas sin etiqueta impresa.
    const admin = usePermissions().hasPermissions(['UpdateSeller']);
    const [reprintRequested, setReprintRequested] = useState(() => readReprintMode(window.location.search));
    const reprintMode = reprintRequested && admin;
    const navigate = useNavigate();
    // ECOMM-223: «Descargar PDF» o «Imprimir» en curso, y el aviso de lo que se imprimió.
    const [finishing, setFinishing] = useState<'' | 'download' | 'print'>('');
    const [printed, setPrinted] = useState<{ labels: number; reprint: boolean } | null>(null);
    const reprintPairs = reprints.reduce((sum, entry) => sum + entry.pairs, 0);
    const reprintKey = reprints.map(entry => entry.batch).join(',');
    // ECOMM-205: impresiones anteriores del ingreso (quién y cuándo). ECOMM-223: cuenta al descargar o imprimir.
    const [batchPrints, setBatchPrints] = useState<BatchPrint[]>([]);
    const [pdfPreview, setPdfPreview] = useState<{ url: string; result: LabelPdfSummary; blob: Blob; jobId: string } | null>(null);
    const [pdfBusy, setPdfBusy] = useState(false);
    const [pdfError, setPdfError] = useState('');
    const [automaticRows, setAutomaticRows] = useState(true);
    const [manualColumns, setManualColumns] = useState(false);
    // ECOMM-217: qué se bajó al tope que deja legible el código de barras.
    const [sheetNotice, setSheetNotice] = useState('');
    const [busy, setBusy] = useState(false);
    const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState(false);
    // ECOMM-199: deshacer y rehacer. `historyKey` cambia al abrir otra plantilla: ahí el historial empieza de nuevo.
    const [historyKey, setHistoryKey] = useState(0);
    const [history, setHistory] = useState(() => createHistory<Snapshot>({ areas: [], widthMm: 70, heightMm: 40, labelMargin: 0, cutMarks: false, gridDensity: 1, cellWidthMm: DEFAULT_CELL_MM, cellHeightMm: DEFAULT_CELL_MM }));
    const historySeen = useRef({ key: 0, time: 0, areas: 0 });
    // ECOMM-168: el editor de la plantilla va en un modal que abren «Nueva» y cada plantilla guardada.
    const [editorOpen, setEditorOpen] = useState(false);
    const [canvasElement, setCanvasElement] = useState<HTMLDivElement | null>(null);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');

    useEffect(() => { setLogoSellerId(''); }, [activeChannel?.id]);

    const templates = useQuery({ queryKey: ['footwear-label-templates'], queryFn: () => api.query<{ labelTemplates: SavedTemplate[] }>(templatesQuery) });
    // El primer producto del almacén presta la variante de ejemplo del editor cuando no llegan cajas de Bodega.
    const products = useQuery({ queryKey: ['footwear-label-products', activeChannel?.id], queryFn: () => api.query<{ products: { items: ProductChoice[] } }>(productsQuery, { search: '' }), refetchOnMount: 'always' });
    // ECOMM-142: cualquier variable de «Mi negocio» necesita los datos del negocio (antes, solo el logo).
    const needsBusinessLogo = areas.some(area => area.kind === 'field' && LABEL_FIELDS.some(field => field.key === area.field && field.group === 'BUSINESS'));
    const variants = useQuery({ queryKey: ['footwear-label-variants', activeChannel?.id, productId, logoSellerId, needsBusinessLogo], queryFn: () => fetchVariants(productId, logoSellerId, needsBusinessLogo), enabled: Boolean(productId), placeholderData: previous => previous });
    const exampleProductId = productId || products.data?.products.items[0]?.id || '';
    // ECOMM-179: la variante de ejemplo siempre trae los datos del negocio (para saber qué variables de «Mi negocio» se pueden
    // usar) y conserva la anterior mientras se actualiza: antes, al agregar la primera variable del negocio, la consulta
    // cambiaba y el lienzo se dibujaba un momento sin datos, con otros tamaños.
    const sampleQuery = useQuery({ queryKey: ['footwear-label-example', activeChannel?.id, exampleProductId, logoSellerId], queryFn: () => fetchSampleVariant(exampleProductId, logoSellerId), enabled: !products.isLoading, placeholderData: previous => previous });
    const warehouseBusiness = useQuery({ queryKey: ['footwear-label-warehouse-business', activeChannel?.id], queryFn: fetchWarehouseBusiness, refetchOnMount: 'always' });
    // ECOMM-199: siempre hay una variante de ejemplo (la real o una de muestra) con los datos del almacén.
    const example = useMemo(() => buildExample(sampleQuery.data ?? undefined, warehouseBusiness.data), [sampleQuery.data, warehouseBusiness.data]);
    // Las variables de «Mi negocio» se activan según lo que registró el almacén activo.
    const business = warehouseBusiness.data?.business ?? example.businessLogo?.business ?? null;

    useEffect(() => {
        let active = true;
        void QRCode.toDataURL(QR_PREVIEW, { margin: 4, errorCorrectionLevel: 'M' })
            .then(value => { if (active) setQrPreview(value); })
            .catch(() => { if (active) setQrPreview(''); });
        return () => { active = false; };
    }, []);

    const quantityMatrix = useMemo(() => {
        const sizes = new Set<string>();
        const rows = new Map<string, { color: string; upper: string; sole: string; bySize: Map<string, LabelVariant[]> }>();
        // ECOMM-209: solo las variantes de las cajas que llegaron de Bodega.
        const fromReceipts = new Set(reprints.map(entry => String(entry.variantId)));
        for (const variant of (variants.data || []).filter(item => fromReceipts.has(String(item.id)))) {
            const fields = labelFields(variant);
            const size = fields.talla || 'Única';
            const color = fields.color || '-';
            const upper = fields.capellada || '-';
            const sole = fields.suela || '-';
            const key = JSON.stringify([color, upper, sole]);
            const row = rows.get(key) || { color, upper, sole, bySize: new Map<string, LabelVariant[]>() };
            row.bySize.set(size, [...(row.bySize.get(size) || []), variant]);
            rows.set(key, row);
            sizes.add(size);
        }
        return {
            sizes: [...sizes].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })),
            rows: [...rows.entries()].sort((a, b) =>
                a[1].color.localeCompare(b[1].color, 'es') || a[1].upper.localeCompare(b[1].upper, 'es') || a[1].sole.localeCompare(b[1].sole, 'es'),
            ).map(([key, row]) => ({ key, ...row })),
        };
    }, [variants.data, reprintKey]);
    // ECOMM-217: el código de barras en la hoja que se edita: cuánto mide, y hasta cuántas columnas y filas sigue legible.
    const previewDesign = useMemo(() => previewRequest ? JSON.parse(previewRequest.draft.design) as Record<string, unknown> : null, [previewRequest]);
    const previewMetrics = useMemo(() => {
        if (!previewRequest || !previewDesign) return null;
        const minimum = minimumLabelSize(previewDesign, previewRequest.draft);
        try {
            const limits = barcodeSheetLimits(minimum, sheetEdit);
            const metrics = labelSheetMetrics(previewRequest.draft, sheetEdit);
            const printed = { widthMm: metrics.labelWidthMm, heightMm: metrics.labelHeightMm };
            return { ...metrics, limits, minimum, error: barcodeSheetError(previewDesign, previewRequest.draft, sheetEdit), barcodes: barcodeAreas(previewDesign, previewRequest.draft).map(area => barcodeInLabel(area, printed)) };
        } catch { return null; }
    }, [previewRequest, previewDesign, sheetEdit]);

    useEffect(() => {
        const finishSelection = () => { setDragging(false); moving.current = null; setMovingId(''); };
        window.addEventListener('pointerup', finishSelection);
        window.addEventListener('pointercancel', finishSelection);
        return () => {
            window.removeEventListener('pointerup', finishSelection);
            window.removeEventListener('pointercancel', finishSelection);
        };
    }, []);

    // El lienzo existe solo con el modal abierto: se mide cuando aparece (antes, una sola vez al cargar la página).
    useEffect(() => {
        if (!canvasElement) return;
        const observer = new ResizeObserver(entries => setLabelCanvasWidth(entries[0].contentRect.width));
        observer.observe(canvasElement);
        return () => observer.disconnect();
    }, [canvasElement]);

    useEffect(() => {
        if (!viewportElement) return;
        // ECOMM-203: se mide sin descontar las barras de desplazamiento. Con `contentRect`, al acercar aparecían las barras,
        // el área medida se achicaba, la etiqueta se dibujaba más chica, las barras desaparecían y volvía a crecer: el lienzo
        // parpadeaba sin parar cerca del 120-130 %, sobre todo con las columnas laterales abiertas, que angostan el área.
        const measure = (element: HTMLElement) => {
            const style = window.getComputedStyle(element);
            const px = (value: string) => Number.parseFloat(value) || 0;
            const width = element.offsetWidth - px(style.borderLeftWidth) - px(style.borderRightWidth) - px(style.paddingLeft) - px(style.paddingRight);
            const height = element.offsetHeight - px(style.borderTopWidth) - px(style.borderBottomWidth) - px(style.paddingTop) - px(style.paddingBottom);
            setViewport(current => current.width === width && current.height === height ? current : { width, height });
        };
        const observer = new ResizeObserver(entries => measure(entries[0].target as HTMLElement));
        observer.observe(viewportElement);
        return () => observer.disconnect();
    }, [viewportElement]);

    useEffect(() => {
        if (!previewRequest) { setPdfPreview(null); return; }
        let active = true;
        setPdfBusy(true);
        setPdfError('');
        setPdfPreview(null);
        setPdfProgress({ state: 'waiting', progress: 0 });
        const timer = window.setTimeout(() => {
            generateWorkerFile('labels', { input: { draft: previewRequest.draft, items: previewRequest.items.filter(item => item.quantity > 0).map(item => ({ variantId: item.variant.id, quantity: item.quantity, copiesPerPair: (item as any).copiesPerPair || 1 })), layout: sheetLayout, ...(previewRequest.reprintBatch ? { reprintBatch: previewRequest.reprintBatch } : {}), ...(previewRequest.reprintBatches ? { reprintBatches: previewRequest.reprintBatches } : {}), ...(previewRequest.onlyReception ? { onlyReception: true } : {}), ...(previewRequest.reprint ? { reprint: true } : {}) } }, () => !active, progress => { if (active) setPdfProgress(progress); })
                // ECOMM-223: la vista previa no cuenta como impresión; se anota al descargar o imprimir.
                .then(result => { if (active) setPdfPreview({ url: URL.createObjectURL(result.blob), result: result.result, blob: result.blob, jobId: String(result.id) }); })
                .catch(error => { if (active) setPdfError(error instanceof Error ? error.message : 'No se pudo crear el PDF.'); })
                .finally(() => { if (active) setPdfBusy(false); });
        }, 500);
        return () => { active = false; window.clearTimeout(timer); };
    }, [previewRequest, sheetLayout]);

    useEffect(() => () => { if (pdfPreview?.url) URL.revokeObjectURL(pdfPreview.url); }, [pdfPreview?.url]);
    useEffect(() => {
        if (!reprint) return;
        let active = true;
        void loadBatchPrints(reprints.map(entry => entry.batch)).then(prints => { if (active) setBatchPrints(prints); }).catch(() => undefined);
        api.query<{ productVariant: { id: string; product: ProductChoice } | null }>(reprintVariantQuery, { id: reprint.variantId })
            .then(result => {
                if (!active) return;
                if (!result.productVariant) { setFailure('La variante de ese ingreso ya no está en este almacén.'); setReprints([]); return; }
                selectProduct(result.productVariant.product);
                // ECOMM-212: una variante puede venir de varios ingresos.
                setQuantities(reprints.reduce<Record<string, number>>((all, entry) => ({ ...all, [entry.variantId]: (all[entry.variantId] ?? 0) + entry.pairs }), {}));
            })
            .catch(() => { if (active) setFailure('No se pudo cargar la variante del ingreso.'); });
        return () => { active = false; };
    }, [reprintKey]);

    /** ECOMM-205: impresiones anteriores de los ingresos, de la más antigua a la más reciente; un PDF con varios ingresos cuenta una vez. */
    async function loadBatchPrints(batches: string[]) {
        const lists = await Promise.all(batches.map(batchId => api.query<{ labelBatchPrints: BatchPrint[] }>(batchPrintsQuery, { batchId }).then(result => result.labelBatchPrints)));
        return printRounds(lists);
    }

    const selectedRange = selectionStart && selectionEnd ? range(selectionStart, selectionEnd) : null;
    const selectedArea = areas.find(area => area.id === selectedAreaId);
    const selectionConflict = Boolean(selectedRange && !selectedAreaId && areas.some(area => overlaps(area, selectedRange)));
    const hasPickingQr = areas.some(area => area.kind === 'field' && area.field === PICKING_QR_FIELD);
    // ECOMM-205: el código de barras (Code128 del SKU descriptivo) también es obligatorio.
    const hasBarcode = areas.some(area => area.kind === 'field' && area.field === BARCODE_FIELD);
    const canvasScale = labelCanvasWidth && widthMm > 0 ? labelCanvasWidth / (widthMm * SCALE) : 1;
    const visibleLabelMargin = [widthMm, heightMm, labelMargin].every(Number.isFinite) ? Math.max(0, Math.min(labelMargin, Math.min(widthMm, heightMm) / 2 - 0.5)) : 0;
    const grid = useMemo(() => labelGrid(widthMm, heightMm, { gridDensity, labelMargin: visibleLabelMargin, cellWidthMm, cellHeightMm }), [widthMm, heightMm, gridDensity, visibleLabelMargin, cellWidthMm, cellHeightMm]);
    // ECOMM-208: un código de barras más chico de lo que lee una pistola 1D no se guarda. ECOMM-217: se compara con la etiqueta
    // y no en milímetros, porque las medidas de la plantilla son relativas.
    const barcodeSize = useMemo(() => {
        const label = { widthMm, heightMm };
        if (!hasBarcode || !(widthMm > 0) || !(heightMm > 0)) return { error: null, selected: null };
        const measure = (list: GridArea[]) => JSON.parse(createDesign(list, grid, cutMarks));
        const own = selectedArea?.kind === 'field' && selectedArea.field === BARCODE_FIELD ? barcodeAreas(measure([selectedArea]), label)[0] : undefined;
        return { error: barcodeSizeError(measure(areas), label), selected: own ? { size: barcodeInLabel(own, suggestedLabelSize(label)), share: barcodeShares(own, label) } : null };
    }, [areas, selectedArea, widthMm, heightMm, grid, cutMarks, hasBarcode]);
    const labelsPerSheet = sheetEdit.columns * sheetEdit.rows;
    const sheetDirty = JSON.stringify(sheetEdit) !== JSON.stringify(sheetLayout);
    // ECOMM-179: ancho de la etiqueta con zoom 100 %: entra entera en el área del lienzo (descontando su relleno).
    const fitWidth = viewport.width > 0 && widthMm > 0 && heightMm > 0 ? Math.max(120, Math.min(viewport.width - 32, (viewport.height - 32) * widthMm / heightMm)) : 0;
    const totalLabels = previewRequest?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
    const exampleFields = useMemo(() => labelFields(example), [example]);
    // ECOMM-209: variables de la plantilla elegida, para detallarlas junto a su vista.
    const usedVariables = useMemo(() => templateVariables(areas, exampleFields), [areas, exampleFields]);
    const selectedTextSizing = useMemo(() => selectedArea && isTextArea(selectedArea)
        ? textSizing(selectedArea, grid, exampleFields, labelColors(example))
        : null, [selectedArea, grid, exampleFields, example]);

    useEffect(() => {
        let active = true;
        // ECOMM-179: la vista dibujada anterior se conserva hasta que llega la nueva (antes se borraba y, durante la espera,
        // las áreas se mostraban con la vista aproximada, con otros tamaños).
        if (!areas.length || !(widthMm > 0) || !(heightMm > 0)) { setRenderedLabel(null); return; }
        const timer = window.setTimeout(() => {
            const design = createDesign(areas, grid, cutMarks);
            void renderLabel({ name, widthMm, heightMm, design }, example)
                .then(image => { if (active) setRenderedLabel(image); })
                .catch(() => { if (active) setRenderedLabel(null); });
        }, 150);
        return () => { active = false; window.clearTimeout(timer); };
    }, [areas, widthMm, heightMm, grid, cutMarks, example, name]);

    useEffect(() => {
        const snapshot: Snapshot = { areas, widthMm, heightMm, labelMargin, cutMarks, gridDensity, cellWidthMm, cellHeightMm };
        const now = Date.now();
        const seen = historySeen.current;
        if (seen.key !== historyKey) {
            historySeen.current = { key: historyKey, time: 0, areas: areas.length };
            setHistory(createHistory(snapshot));
            return;
        }
        const merge = now - seen.time < HISTORY_MERGE_MS && seen.areas === areas.length;
        historySeen.current = { key: historyKey, time: now, areas: areas.length };
        setHistory(current => recordHistory(current, snapshot, merge));
    }, [historyKey, areas, widthMm, heightMm, labelMargin, cutMarks, gridDensity, cellWidthMm, cellHeightMm]);

    /** Aplica un paso del historial al editor. */
    function travel(next: ReturnType<typeof createHistory<Snapshot>>) {
        if (next === history) return;
        const state = next.present;
        // El efecto que registra cambios ve el mismo estado que `present` y no agrega otro paso.
        historySeen.current = { ...historySeen.current, time: 0, areas: state.areas.length };
        setHistory(next);
        setAreas(state.areas); setWidthMm(state.widthMm); setHeightMm(state.heightMm); setLabelMargin(state.labelMargin); setCutMarks(state.cutMarks); setGridDensity(state.gridDensity); setCellWidthMm(state.cellWidthMm); setCellHeightMm(state.cellHeightMm);
        setSizeDraft(null); setSizeNotice('');
        setSelectionStart(null); setSelectionEnd(null);
        if (!state.areas.some(area => area.id === selectedAreaId)) setSelectedAreaId('');
    }
    const undo = () => travel(undoHistory(history));
    const redo = () => travel(redoHistory(history));

    // ECOMM-199: la rueda del mouse acerca y aleja el lienzo; con Mayús sigue desplazándolo.
    useEffect(() => {
        if (!viewportElement) return;
        let pending = 0;
        const onWheel = (event: WheelEvent) => {
            if (event.shiftKey) return;
            event.preventDefault();
            pending += event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY;
            if (Math.abs(pending) < WHEEL_THRESHOLD) return;
            const direction = pending < 0 ? 1 : -1;
            pending = 0;
            setZoom(current => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, current + direction * WHEEL_ZOOM_STEP)));
        };
        viewportElement.addEventListener('wheel', onWheel, { passive: false });
        return () => viewportElement.removeEventListener('wheel', onWheel);
    }, [viewportElement]);

    /** Supr o Retroceso quitan el área elegida; Ctrl+Z y Ctrl+Y deshacen y rehacen. En un campo de texto no actúan. */
    function handleEditorKeys(event: KeyboardEvent<HTMLElement>) {
        const target = event.target as HTMLElement;
        if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
        const key = event.key.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && (key === 'z' || key === 'y')) {
            event.preventDefault();
            if (key === 'y' || event.shiftKey) redo(); else undo();
        } else if ((event.key === 'Delete' || event.key === 'Backspace') && selectedAreaId) {
            event.preventDefault();
            removeSelectedArea();
        } else if (event.altKey && selectedAreaId && ARROW_STEPS[event.key]) {
            // ECOMM-206: Alt + flechas mueve el área elegida una celda (alternativa al arrastre).
            event.preventDefault();
            moveSelectedArea(...ARROW_STEPS[event.key]);
        }
    }

    /**
     * ECOMM-236: cambia la medida de la etiqueta. La celda no cambia: cambia cuántas entran, así las áreas conservan su
     * tamaño. Devuelve por qué no se puede, o `null` si se aplicó.
     */
    function resizeLabel(nextWidth: number, nextHeight: number, nextMargin = labelMargin): string | null {
        const margin = Math.max(0, Math.min(Math.min(nextWidth, nextHeight) / 2 - 0.5, Number.isFinite(nextMargin) ? nextMargin : 0));
        const { error, grid: next } = resizedGrid(areas, { widthMm: nextWidth, heightMm: nextHeight, labelMargin: margin }, { gridDensity, cellWidthMm, cellHeightMm });
        if (!next) return error;
        setWidthMm(nextWidth); setHeightMm(nextHeight); setLabelMargin(margin);
        setActiveCell(cell => ({ column: Math.min(cell.column, next.columns - 1), row: Math.min(cell.row, next.rows - 1) }));
        setSelectionStart(null); setSelectionEnd(null);
        return null;
    }

    /** Mientras se escribe, la medida se aplica cuando es válida; al salir del campo, una inválida vuelve a la actual y se explica. */
    function typeSize(axis: 'width' | 'height', text: string) {
        const next = { width: sizeDraft?.width ?? String(widthMm), height: sizeDraft?.height ?? String(heightMm), [axis]: text };
        if (text.trim() && !resizeLabel(Number(next.width), Number(next.height))) { setSizeDraft(null); setSizeNotice(''); return; }
        setSizeDraft(next);
    }

    function commitSize() {
        if (!sizeDraft) return;
        const error = resizeLabel(Number(sizeDraft.width), Number(sizeDraft.height));
        setSizeDraft(null);
        setSizeNotice(error ? `Se mantuvo ${units(widthMm)} × ${units(heightMm)}. ${error}` : '');
    }

    function applyPreset(preset: typeof LABEL_SIZE_PRESETS[number]) {
        const error = resizeLabel(preset.widthMm, preset.heightMm);
        setSizeDraft(null);
        setSizeNotice(error ? `No se aplicó ${preset.key} (${preset.widthMm} × ${preset.heightMm}). ${error}` : '');
    }

    function changeMargin(value: number) {
        const error = resizeLabel(widthMm, heightMm, value || 0);
        setSizeNotice(error ? `Se mantuvo el margen de ${units(labelMargin)}. ${error}` : '');
    }

    function changeDensity(next: number) {
        if (next === gridDensity) return;
        const remapped = areas.map(area => ({
            ...area,
            fromColumn: Math.floor(area.fromColumn * next / gridDensity),
            toColumn: Math.ceil((area.toColumn + 1) * next / gridDensity) - 1,
            fromRow: Math.floor(area.fromRow * next / gridDensity),
            toRow: Math.ceil((area.toRow + 1) * next / gridDensity) - 1,
        }));
        if (remapped.some((area, index) => remapped.some((other, otherIndex) => otherIndex > index && overlaps(other, area)))) {
            setFailure('Esta densidad uniría áreas distintas. Sepáralas o elimina una antes de reducir la cuadrícula.');
            return;
        }
        // ECOMM-236: con celdas de medida fija, la otra densidad puede tener una celda menos en el borde.
        const nextGrid = labelGrid(widthMm, heightMm, { gridDensity: next, labelMargin: visibleLabelMargin, cellWidthMm, cellHeightMm });
        if (nextGrid.columns * nextGrid.rows > MAX_GRID_CELLS) {
            setFailure(`La densidad ${DENSITY_NAMES[next]} tendría ${nextGrid.columns * nextGrid.rows} celdas en esta etiqueta. Elige una más gruesa o achica la etiqueta.`);
            return;
        }
        if (remapped.some(area => area.toColumn >= nextGrid.columns || area.toRow >= nextGrid.rows)) {
            setFailure('Con esta densidad, un área del borde quedaría fuera de la etiqueta. Muévela una celda hacia adentro o agranda la etiqueta.');
            return;
        }
        setAreas(remapped);
        setGridDensity(next);
        setActiveCell({ column: 0, row: 0 });
        setSelectionStart(null);
        setSelectionEnd(null);
        setMessage('');
        setFailure('');
    }

    function areaPreview(area: GridArea) {
        const imageSource = area.kind === 'image' ? area.image : area.kind === 'field' && area.field === 'foto' ? exampleFields?.foto : area.kind === 'field' && area.field === 'logoNegocio' ? exampleFields?.logoNegocio : area.kind === 'field' && area.field === 'barcode' && exampleFields ? safeBoxBarcode(exampleFields.sku) : area.kind === 'field' && area.field === 'qr' ? qrPreview : '';
        if (imageSource) return <img src={imageSource} alt="Vista previa del área" className="max-h-full max-w-full object-contain" style={{ transform: `scale(${Math.min(area.kind === 'field' && ['qr', 'barcode'].includes(area.field) ? 100 : 200, area.contentScale) / 100})` }} />;
        if (area.kind === 'field' && area.field === 'color') {
            return <span className="inline-flex max-h-full max-w-full flex-col justify-center">
                {labelColors(example).map((color, index) => (
                    <span key={index} className="inline-flex items-center gap-[0.35em] whitespace-nowrap">
                        <span className="inline-block h-[0.9em] w-[0.9em] shrink-0 border border-slate-800" style={{ backgroundColor: color.fill, borderRadius: area.colorShape === 'circle' ? '50%' : 0, clipPath: area.colorShape === 'star' ? 'polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)' : area.colorShape === 'heart' ? 'polygon(50% 90%,5% 45%,5% 20%,25% 5%,50% 22%,75% 5%,95% 20%,95% 45%)' : undefined }} />
                        {color.name}
                    </span>
                ))}
            </span>;
        }
        if (area.kind === 'text') return area.text;
        if (area.kind === 'image') return 'Imagen fija';
        if (isImageField(area.field)) return FIELD_LABELS[area.field];
        return exampleFields[area.field] || FIELD_LABELS[area.field];
    }

    /** ECOMM-179: nombre del área para el tooltip del lienzo. */
    function areaName(area: GridArea) {
        if (area.kind === 'text') return `Texto fijo: ${area.text}`;
        if (area.kind === 'image') return 'Imagen fija';
        return FIELD_LABELS[area.field];
    }

    function newTemplate() {
        resetTemplate();
        setEditorOpen(true);
    }

    function resetTemplate() {
        setHistoryKey(key => key + 1);
        setTemplateId(''); setName('Etiqueta de calzado'); setWidthMm(70); setHeightMm(40); setLabelMargin(0); setCutMarks(false); setGridDensity(1); setAreas([]);
        setCellWidthMm(DEFAULT_CELL_MM); setCellHeightMm(DEFAULT_CELL_MM); setSizeDraft(null); setSizeNotice('');
        setActiveCell({ column: 0, row: 0 }); setSelectionStart(null); setSelectionEnd(null); setSelectedAreaId(''); setMessage(''); setFailure('');
    }

    /** ECOMM-179: pulsar una plantilla solo la elige para generar etiquetas; «Editar» abre el editor. */
    function selectTemplate(template: SavedTemplate) {
        const loadedAreas = gridAreasFromDesign(template.design);
        const settings = JSON.parse(template.design) as { gridDensity?: number; labelMargin?: number; cellWidthMm?: number; cellHeightMm?: number; cutMarks?: boolean; objects?: unknown[] };
        // ECOMM-236: una plantilla anterior conserva la celda de su cuadrícula de 12 × 8; si se agranda, suma celdas de esa medida.
        const loadedGrid = labelGrid(template.widthMm, template.heightMm, settings);
        const density = settings.gridDensity;
        setHistoryKey(key => key + 1);
        setTemplateId(template.id); setName(template.name); setWidthMm(template.widthMm); setHeightMm(template.heightMm);
        setLabelMargin(typeof settings.labelMargin === 'number' && Number.isFinite(settings.labelMargin) ? Math.max(0, Math.min(settings.labelMargin, Math.min(template.widthMm, template.heightMm) / 2 - 0.5)) : 0);
        setCutMarks(settings.cutMarks === true);
        setGridDensity(density && [1, 2, 3, 4].includes(density) ? density : 1);
        setCellWidthMm(loadedGrid.baseWidthMm); setCellHeightMm(loadedGrid.baseHeightMm); setSizeDraft(null); setSizeNotice('');
        setAreas(loadedAreas); setActiveCell({ column: 0, row: 0 }); setSelectionStart(null); setSelectionEnd(null); setSelectedAreaId(loadedAreas[0]?.id || '');
        setFailure('');
        setMessage(loadedAreas.length || !settings.objects?.length ? '' : 'Esta plantilla usaba el editor libre anterior. Asígnale nuevamente las áreas en la cuadrícula para actualizarla.');
    }

    function startSelection(point: GridPoint, fromPointer = false) {
        const area = areas.find(value => contains(value, point));
        setSelectionStart(area ? { column: area.fromColumn, row: area.fromRow } : point);
        setSelectionEnd(area ? { column: area.toColumn, row: area.toRow } : point);
        setDragging(!area);
        setSelectedAreaId(area?.id || '');
        setMoveNotice('');
        // ECOMM-206: presionar un área con el mouse empieza a arrastrarla; con el teclado solo la elige.
        moving.current = area && fromPointer ? { id: area.id, origin: point, start: { fromColumn: area.fromColumn, toColumn: area.toColumn, fromRow: area.fromRow, toRow: area.toRow } } : null;
        setMovingId(area && fromPointer ? area.id : '');
    }

    /** ECOMM-206: deja el área en `bounds` y la selección sobre ella. */
    function placeArea(id: string, bounds: AreaBounds) {
        const current = areas.find(area => area.id === id);
        if (!current || sameBounds(current, bounds)) return;
        setAreas(list => list.map(area => area.id === id ? { ...area, ...bounds } : area));
        setSelectionStart({ column: bounds.fromColumn, row: bounds.fromRow });
        setSelectionEnd({ column: bounds.toColumn, row: bounds.toRow });
    }

    /** ECOMM-206: el área sigue al mouse por la cuadrícula; no sale del lienzo ni pisa otra área. */
    function dragArea(point: GridPoint) {
        const move = moving.current;
        if (!move) return;
        const result = moveArea(areas, move.id, move.start, point.column - move.origin.column, point.row - move.origin.row, grid.columns, grid.rows);
        if (!result.bounds) { setMoveNotice(`No se puede mover ahí: ese espacio lo usa «${areaName(result.blockedBy)}».`); return; }
        setMoveNotice('');
        placeArea(move.id, result.bounds);
    }

    /** ECOMM-206: mueve el área elegida una celda con Alt + flechas o con los botones de «Posición». */
    function moveSelectedArea(columns: number, rows: number) {
        if (!selectedArea) return;
        const result = moveArea(areas, selectedArea.id, selectedArea, columns, rows, grid.columns, grid.rows);
        if (!result.bounds) { setMoveNotice(`No se puede mover ahí: ese espacio lo usa «${areaName(result.blockedBy)}».`); return; }
        if (sameBounds(result.bounds, selectedArea)) { setMoveNotice('El área ya llegó al borde de la etiqueta.'); return; }
        setMoveNotice('');
        placeArea(selectedArea.id, result.bounds);
    }

    function extendSelection(point: GridPoint) {
        if (dragging) setSelectionEnd(point);
    }

    function handleCellKeyDown(event: KeyboardEvent<HTMLButtonElement>, point: GridPoint) {
        // Alt + flechas mueve el área elegida: lo atiende el editor.
        if (event.altKey && ARROW_STEPS[event.key]) return;
        const totalCols = grid.columns;
        const totalRows = grid.rows;
        let nextCol = point.column;
        let nextRow = point.row;
        if (event.key === 'ArrowRight') nextCol = Math.min(totalCols - 1, point.column + 1);
        else if (event.key === 'ArrowLeft') nextCol = Math.max(0, point.column - 1);
        else if (event.key === 'ArrowDown') nextRow = Math.min(totalRows - 1, point.row + 1);
        else if (event.key === 'ArrowUp') nextRow = Math.max(0, point.row - 1);
        else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            startSelection(point);
            setDragging(false);
            return;
        } else if (event.key === 'Escape') {
            setSelectionStart(null);
            setSelectionEnd(null);
            setDragging(false);
            return;
        } else {
            return;
        }
        event.preventDefault();
        const next = { column: nextCol, row: nextRow };
        setActiveCell(next);
        gridRef.current?.querySelector<HTMLButtonElement>(`[data-col="${next.column}"][data-row="${next.row}"]`)?.focus();
        if (event.shiftKey) {
            if (!selectionStart) setSelectionStart(point);
            setSelectionEnd(next);
        }
    }

    /** Agrega el área en las celdas elegidas. ECOMM-199: no pisa otra (antes la borraba sin avisar). */
    function addArea(area: NewArea) {
        if (!selectedRange) { setFailure('Primero selecciona una o más celdas de la cuadrícula.'); return false; }
        const taken = areas.filter(current => overlaps(current, selectedRange));
        if (taken.length) {
            setFailure(`No se puede colocar ahí: ese espacio ya lo usa ${taken.map(current => `«${areaName(current)}»`).join(', ')}. Elige celdas libres o elimina primero esa área.`);
            return false;
        }
        const id = `area-${Date.now()}`;
        // ECOMM-206: el código de barras y el texto se giran solos en un área más alta que ancha.
        const rotation = automaticRotation(area, cellsSize(selectedRange, grid));
        const placed = { id, ...selectedRange, ...area, rotation } as GridArea;
        // ECOMM-217: un área chica para el código de barras crece hasta el mínimo legible, si tiene espacio libre.
        const bounds = area.kind === 'field' && area.field === BARCODE_FIELD ? readableBounds(placed) : null;
        setAreas(current => [...current, { ...placed, ...bounds }]);
        if (bounds && !sameBounds(bounds, selectedRange)) setMessage('El área creció hasta el mínimo que lee una pistola 1D.');
        setSelectedAreaId(id);
        setSelectionStart(null);
        setSelectionEnd(null);
        return true;
    }

    /** ECOMM-217: celdas del área del código de barras con el mínimo legible; `null` si no hay espacio libre. */
    function readableBounds(area: GridArea) {
        return readableBarcodeBounds(area, areas.filter(other => other.id !== area.id), { widthMm, heightMm }, grid.columns, grid.rows, visibleLabelMargin, { widthMm: grid.cellWidthMm, heightMm: grid.cellHeightMm });
    }

    function growSelectedBarcode() {
        if (!selectedArea) return;
        const bounds = readableBounds(selectedArea);
        if (bounds) { setMoveNotice(''); placeArea(selectedArea.id, bounds); }
        else setFailure('No hay espacio libre para agrandar el código de barras. Mueve o quita el área de al lado, o gira el código en «Variable».');
    }

    function assign(field: LabelField) {
        // ECOMM-199: sin aviso por cada variable; el lienzo ya muestra el resultado.
        const added = addArea({ kind: 'field', field, ...(field === 'qrLink' ? { link: '' } : {}), ...DEFAULT_AREA_STYLE } as NewArea);
        if (added && field === 'qrLink') window.setTimeout(() => editSelectedArea('variable'), 0);
    }

    /** ECOMM-142: «Editar» junto a «Guardar plantilla» lleva a las propiedades del área seleccionada. */
    function editSelectedArea(tab: 'area' | 'variable' | 'texto' = 'area') {
        setRightCollapsed(false);
        setAreaTab(tab);
        areaPanel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.setTimeout(() => areaPanel.current?.querySelector<HTMLElement>('input, select, textarea')?.focus(), 150);
    }

    async function addIcon(icon: LucideIcon) {
        if (!selectedRange) { setFailure('Primero selecciona un área para el ícono.'); return; }
        try {
            addArea({ kind: 'image', image: await iconImage(icon, iconColor), ...DEFAULT_AREA_STYLE });
        } catch (error) { setFailure(error instanceof Error ? error.message : 'No se pudo agregar el ícono.'); }
    }

    function addText() {
        if (!selectedRange) { setFailure('Primero selecciona una o más celdas de la cuadrícula.'); return; }
        addArea({ kind: 'text', text: 'Texto fijo', ...DEFAULT_AREA_STYLE });
    }

    function addImage(file?: File) {
        if (!selectedRange) { setFailure('Primero selecciona un área para la imagen.'); return; }
        if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 300_000) {
            setFailure('Usa una imagen PNG, JPEG o WebP de hasta 300 KB.'); return;
        }
        const reader = new FileReader();
        reader.onload = () => { addArea({ kind: 'image', image: String(reader.result), ...DEFAULT_AREA_STYLE }); };
        reader.readAsDataURL(file);
    }

    function updateSelectedArea(update: Partial<AreaStyle> & { text?: string; image?: string; field?: LabelField; link?: string }) {
        if (!selectedAreaId) return;
        setAreas(current => current.map(area => area.id === selectedAreaId ? { ...area, ...update } as GridArea : area));
    }

    function replaceSelectedImage(file?: File) {
        if (!file || selectedArea?.kind !== 'image') return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 300_000) {
            setFailure('Usa una imagen PNG, JPEG o WebP de hasta 300 KB.');
            return;
        }
        const id = selectedArea.id;
        const reader = new FileReader();
        reader.onload = () => setAreas(current => current.map(area => area.id === id && area.kind === 'image' ? { ...area, image: String(reader.result) } : area));
        reader.readAsDataURL(file);
    }

    function removeSelectedArea() {
        if (!selectedAreaId) return;
        setAreas(current => current.filter(area => area.id !== selectedAreaId));
        setSelectedAreaId(''); setSelectionStart(null); setSelectionEnd(null);
    }

    /** `printing`: al imprimir, la hoja decide cuánto mide el código; el mínimo de la plantilla solo se exige al guardar. */
    function draft(printing = false): LabelTemplateDraft {
        if (!name.trim()) throw new Error('Indica un nombre para la plantilla.');
        if (![widthMm, heightMm].every(Number.isFinite) || widthMm < 20 || heightMm < 15 || widthMm > 200 || heightMm > 287) throw new Error('La etiqueta debe tener entre 20 × 15 y 200 × 287 unidades.');
        if (!Number.isFinite(labelMargin) || labelMargin < 0 || labelMargin >= Math.min(widthMm, heightMm) / 2) throw new Error('El margen de la etiqueta debe dejar espacio para el contenido.');
        if (!areas.length) throw new Error('Asigna al menos una variable en la cuadrícula.');
        if (!hasPickingQr) throw new Error(PICKING_QR_REQUIRED_MESSAGE);
        if (!hasBarcode) throw new Error(BARCODE_REQUIRED_MESSAGE);
        if (!printing && barcodeSize.error) throw new Error(barcodeSize.error);
        if (areas.some(area => area.kind === 'field' && area.field === 'qrLink' && !validLabelLink(area.link))) throw new Error('Escribe un enlace https para el QR de un enlace.');
        return { name: name.trim(), widthMm, heightMm, design: createDesign(areas, grid, cutMarks) };
    }

    /** Lleva a la variable obligatoria: abre la columna izquierda en «Variables» con el grupo «Códigos» desplegado. */
    function showPickingQrField() {
        setLeftCollapsed(false); setLeftTab('VARIABLES');
        setVariableGroups(groups => (groups.includes('CODES') ? groups : [...groups, 'CODES']));
    }

    /**
     * ECOMM-206: sin el QR de alistamiento o sin el código de barras no se guarda, y lo dice un mensaje flotante en la
     * esquina superior derecha con «Ir a Códigos» (antes, un bloque sobre el lienzo). El servidor también lo rechaza.
     */
    function warnMissingCodes() {
        const missing = [!hasPickingQr && 'QR de alistamiento', !hasBarcode && 'Código de barras'].filter((value): value is string => Boolean(value));
        if (!missing.length) return false;
        toast.error(missing.length === 2 ? 'No se guardó: faltan el QR de alistamiento y el código de barras.' : `No se guardó: falta el ${missing[0] === 'QR de alistamiento' ? 'QR de alistamiento' : 'código de barras'}.`, {
            description: `Selecciona un área del lienzo y pulsa ${missing.map(value => `«${value}»`).join(' y ')} en Variables › Códigos.`,
            duration: ACTION_TOAST_MS.error,
            action: { label: 'Ir a Códigos', onClick: showPickingQrField },
        });
        return true;
    }

    function requestSave() {
        if (warnMissingCodes()) return;
        void save();
    }

    async function save() {
        if (warnMissingCodes()) return;
        setBusy(true); setMessage(''); setFailure('');
        try {
            const result = await api.mutate(saveTemplateMutation, { input: { ...draft(), id: templateId || undefined } }) as { saveLabelTemplate: SavedTemplate };
            setTemplateId(result.saveLabelTemplate.id); await templates.refetch(); setMessage('Plantilla guardada.');
        } catch (error) { setFailure(error instanceof Error ? error.message : 'No se pudo guardar la plantilla.'); }
        finally { setBusy(false); }
    }

    async function removeTemplate() {
        if (!templateId) return;
        setBusy(true); setMessage(''); setFailure('');
        try {
            const result = await api.mutate(deleteTemplateMutation, { id: templateId }) as { deleteLabelTemplate: { result: string; message?: string } };
            if (result.deleteLabelTemplate.result !== 'DELETED') throw new Error(result.deleteLabelTemplate.message || 'No se pudo eliminar la plantilla.');
            resetTemplate(); setEditorOpen(false); await templates.refetch(); setMessage('Plantilla eliminada.');
        } catch (error) { setFailure(error instanceof Error ? error.message : 'No se pudo eliminar la plantilla.'); }
        finally { setBusy(false); }
    }

    function openPdfPreview() {
        setMessage(''); setFailure('');
        try {
            if (!templateId && !areas.length) throw new Error(NO_TEMPLATE_MESSAGE);
            const logo = variants.data?.[0]?.businessLogo;
            if (needsBusinessLogo && (!logo || logo.status !== 'AVAILABLE')) throw new Error(logo ? logoNotice(logo.status, logo.candidates.length > 0) : 'No se pudo comprobar el logo del negocio.');
            const items = (variants.data || []).map(variant => ({ variant, quantity: (quantities[variant.id] || 0) * labelsPerPair, copiesPerPair: labelsPerPair }));
            const total = items.reduce((sum, item) => sum + item.quantity, 0);
            if (!Number.isInteger(total) || total < 1 || total > 1000 || items.some(item => !Number.isInteger(item.quantity) || item.quantity < 0)) {
                throw new Error(total > 1000 ? 'Un PDF admite hasta 1000 etiquetas. Elige menos cajas en Recepción y perchas.' : 'No hay cajas para imprimir. Elige una orden de ingreso en Recepción y perchas.');
            }
            const request = { draft: draft(true), items, reprintBatch: reprints.length === 1 ? reprint?.batch : undefined, reprintBatches: reprints.length > 1 ? reprints.map(entry => ({ variantId: entry.variantId, batch: entry.batch })) : undefined, onlyReception, reprint: reprintMode || undefined };
            const design = JSON.parse(request.draft.design);
            // La distribución inicial es la sugerida para la proporción del lienzo, con el código de barras legible.
            const initial = { ...sheetLayout, ...recommendedSheetGrid(request.draft, sheetLayout, barcodeSheetLimits(minimumLabelSize(design, request.draft), sheetLayout)) };
            const small = barcodeSheetError(design, request.draft, initial);
            if (small) throw new Error(small);
            setAutomaticRows(true);
            setManualColumns(false);
            setSheetNotice('');
            setSheetLayout(initial);
            setSheetEdit(initial);
            setPreviewRequest(request);
        } catch (error) { setFailure(error instanceof Error ? error.message : 'No se pudo abrir la vista previa.'); }
    }

    /** Cambia la hoja en edición: recalcula lo automático y no deja pasar de las columnas y filas que leen bien el código. */
    function updateSheetLayout(update: Partial<LabelSheetLayout>, automatic = { columns: !manualColumns, rows: automaticRows }) {
        const next = { ...sheetEdit, ...update };
        setManualColumns(!automatic.columns);
        setAutomaticRows(automatic.rows);
        if (!previewRequest || !previewDesign) { setSheetEdit(next); return; }
        const fitted = fitSheet(previewRequest.draft, minimumLabelSize(previewDesign, previewRequest.draft), next, automatic);
        setSheetEdit(fitted.layout);
        setSheetNotice(fitted.notice);
    }

    function selectProduct(product: ProductChoice) {
        setLogoSellerId('');
        setProductId(product.id);
        setSelectedProduct(product);
        setQuantities({});
    }

    /**
     * ECOMM-223: «Descargar PDF» e «Imprimir» anotan primero las etiquetas como impresas. Después se descarga o se imprime,
     * se cierra la vista previa y la página vuelve a empezar: el mismo PDF no se puede pedir otra vez.
     */
    async function finishPdf(kind: 'download' | 'print') {
        if (!pdfPreview || !previewRequest || finishing) return;
        // La ventana se abre en el mismo clic; si se abre después de esperar al servidor, el navegador la bloquea.
        const tab = kind === 'print' ? window.open('about:blank', '_blank') : null;
        if (kind === 'print' && !tab) { setPdfError('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes para imprimir.'); return; }
        setFinishing(kind); setPdfError('');
        try {
            const done = (await api.mutate(confirmLabelsMutation, { id: pdfPreview.jobId }) as { confirmMarketplaceLabels: { labels: number; reprint: boolean } }).confirmMarketplaceLabels;
            // Una dirección propia: la de la vista previa se libera al cerrarla.
            const url = URL.createObjectURL(pdfPreview.blob);
            window.setTimeout(() => URL.revokeObjectURL(url), 600000);
            if (tab) {
                tab.location.href = url;
                tab.addEventListener('load', () => { tab.focus(); tab.print(); }, { once: true });
            } else {
                const link = document.createElement('a');
                link.href = url;
                link.download = `etiquetas-${previewRequest.draft.name.trim().replace(/[^a-z0-9]+/gi, '-') || 'calzado'}.pdf`;
                link.click();
            }
            // ECOMM-221: sus órdenes pasan a «Etiquetado» en Recepción y perchas.
            for (const key of ['warehouse-pending', 'warehouse-receipts']) void client.invalidateQueries({ queryKey: [key] });
            startOver(done);
        } catch (error) {
            tab?.close();
            setPdfError(error instanceof Error ? error.message : 'No se pudo registrar la impresión.');
        } finally { setFinishing(''); }
    }

    /** ECOMM-223: sin cajas, sin plantilla y sin los datos del enlace, con el aviso de lo impreso. */
    function startOver(done: { labels: number; reprint: boolean }) {
        setPreviewRequest(null);
        setReprints([]); setReprintRequested(false); setBatchPrints([]);
        setQuantities({}); setSelectedProduct(null); setProductId(''); setLogoSellerId('');
        resetTemplate();
        setPrinted(done);
        void navigate({ to: '/etiquetas', search: {} as never, replace: true });
    }

    // ECOMM-158: `min-w-0` y `contain` en «Generar etiquetas»: la tabla de cantidades ya no ensancha la página (y el lienzo) al elegir un producto.
    return <div className="min-w-0 max-w-full space-y-5 p-6">
        <div><h1 className="text-2xl font-semibold">Etiquetas de calzado</h1><p className="text-sm text-muted-foreground">Pulsa «Nueva» o una plantilla guardada para abrir el editor. Cada plantilla debe llevar el QR de alistamiento y el código de barras.</p></div><p role="note" className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm md:hidden">En el celular puedes imprimir con tus plantillas guardadas. Para <strong>diseñar o editar</strong> una plantilla usa una computadora o tableta: las áreas se eligen arrastrando sobre la cuadrícula.</p>
        {/* ECOMM-208: arriba de las plantillas, cómo queda la elegida, con datos de ejemplo. */}
        <section aria-labelledby="chosen-template-title" className="rounded-md border p-4" data-chosen-template>
            {templateId ? <div className="flex flex-wrap items-start gap-4">
                <div className="w-full max-w-sm shrink-0 overflow-hidden rounded border bg-white" style={{ aspectRatio: `${Math.max(1, widthMm)} / ${Math.max(1, heightMm)}` }}>
                    {renderedLabel ? <img src={renderedLabel} alt={`Vista de ejemplo de la plantilla ${name}`} className="h-full w-full object-contain" /> : <p className="p-3 text-sm text-muted-foreground" aria-busy="true">Dibujando la plantilla…</p>}
                </div>
                <div className="min-w-0 flex-1 basis-56 space-y-1 text-sm">
                    <h2 id="chosen-template-title" className="text-base font-medium">Plantilla elegida: {name}</h2>
                    <p className="text-muted-foreground">{widthMm} × {heightMm} unidades. Vista con datos de ejemplo{exampleFields.producto ? `: ${exampleFields.producto}` : ''}; cada caja lleva su propio QR y su código de barras.</p>
                    {usedVariables.length > 0 && <div className="pt-2" data-template-variables>
                        <h3 className="font-medium">Variables que usa</h3>
                        <dl className="mt-1 divide-y border-y">{usedVariables.map(group => <div key={group.id} className="grid gap-x-4 gap-y-1 py-2 sm:grid-cols-[7rem_minmax(0,1fr)]">
                            <dt className="text-muted-foreground">{group.label}</dt>
                            <dd><ul className="flex flex-wrap gap-x-4 gap-y-1">{group.items.map(item => <li key={item.key} className="min-w-0 [overflow-wrap:anywhere]"><span className="font-medium">{item.label}</span><span className="text-muted-foreground">: {item.example}</span></li>)}</ul></dd>
                        </div>)}</dl>
                    </div>}
                    {barcodeSize.error && <p role="status" className="rounded-md border border-amber-500/50 bg-amber-500/10 p-2" data-small-barcode>El código de barras de esta plantilla es chico: entran menos etiquetas por hoja para que una pistola 1D lo lea. Para aprovechar la hoja, pulsa «Editar» y agranda su área.</p>}
                </div>
            </div> : <>
                <h2 id="chosen-template-title" className="text-base font-medium">Plantilla elegida</h2>
                <p className="text-sm text-muted-foreground">Todavía no elegiste una. Pulsa una plantilla de la lista para ver aquí cómo quedará la etiqueta, o crea una con «Nueva».</p>
            </>}
        </section>
        {/* Plantillas arriba, en una sola fila con desplazamiento horizontal (ECOMM-77). ECOMM-179: la tarjeta solo elige la
            plantilla; «Editar» y «Eliminar» van en el encabezado del bloque. */}
        <TemplateStrip templates={templates.data?.labelTemplates ?? []} selectedId={templateId} loading={templates.isLoading} failed={!!templates.error} busy={busy}
            onSelect={selectTemplate} onEdit={() => setEditorOpen(true)} onDelete={() => setConfirmDeleteTemplate(true)} onNew={newTemplate} />
        {/* ECOMM-199: solo se cierra con la X del encabezado o con «Cerrar»; ni con un clic fuera ni con Escape. */}
        <Dialog open={editorOpen} disablePointerDismissal onOpenChange={(open, details) => { if (!open && details?.reason === 'escape-key') return; setEditorOpen(open); }}>
            <DialogContent className="flex h-[94vh] w-[98vw] flex-col gap-0 p-0 sm:max-w-[1600px]" data-label-editor onKeyDown={handleEditorKeys}>
                <DialogHeader className="shrink-0 border-b px-6 py-4">
                    <DialogTitle>{templateId ? `Editar plantilla: ${name}` : 'Nueva plantilla de etiqueta'}</DialogTitle>
                    <DialogDescription>Selecciona celdas del lienzo y asígnales una variable. El QR de alistamiento es obligatorio.</DialogDescription>
                </DialogHeader>
                {/* ECOMM-179: tres columnas fijas. Izquierda: propiedades de la etiqueta (con sus áreas) y variables, sin scroll.
                    Centro: el lienzo con zoom y scroll en ambos ejes. Derecha: propiedades del área, con su propio scroll.
                    En pantallas angostas las columnas se apilan y desplaza todo el modal. */}
                {/* Revisión del 2026-12-04: columnas laterales plegables (4rem con solo el botón para volver a mostrarlas). */}
                <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[var(--label-left)_minmax(0,1fr)_var(--label-right)] lg:overflow-hidden lg:transition-[grid-template-columns] lg:duration-200 lg:ease-in-out motion-reduce:transition-none" data-label-editor-columns
                    style={{ '--label-left': leftCollapsed ? '4rem' : '24rem', '--label-right': rightCollapsed ? '4rem' : '20rem' } as CSSProperties}>
                    <div id="label-editor-left" className="space-y-3 border-b p-4 text-sm lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-b-0" data-label-left-column data-collapsed={leftCollapsed || undefined}>
                        {leftCollapsed && <div className="hidden justify-center lg:flex"><ColumnToggle side="left" collapsed controls="label-editor-left" label="propiedades y variables" onToggle={() => setLeftCollapsed(false)} /></div>}
                        <Tabs value={leftTab} onValueChange={value => setLeftTab(value as 'PROPERTIES' | 'VARIABLES')} className={leftCollapsed ? 'lg:hidden' : undefined}>
                            <div className="flex items-center gap-2">
                                <TabsList className="grid min-w-0 flex-1 grid-cols-2" data-label-left-tabs><TabsTrigger value="PROPERTIES">Propiedades</TabsTrigger><TabsTrigger value="VARIABLES">Variables</TabsTrigger></TabsList>
                                <ColumnToggle side="left" collapsed={false} controls="label-editor-left" label="propiedades y variables" onToggle={() => setLeftCollapsed(true)} />
                            </div>
                            <TabsContent value="PROPERTIES" className="mt-3">
                        <section className="space-y-3 rounded-md border p-3" data-label-properties>
                            <h2 className="font-medium">Propiedades de la etiqueta</h2>
                            <label className="block text-xs">Nombre<input value={name} onChange={event => setName(event.target.value)} maxLength={100} className="mt-1 h-9 w-full rounded-md border bg-background px-2" /></label>
                            {/* ECOMM-236: tamaños usuales; el que coincide con la medida actual queda marcado. */}
                            <div className="space-y-1">
                                <p id="label-size-presets" className="text-xs">Tamaño predefinido</p>
                                <div role="group" aria-labelledby="label-size-presets" className="grid grid-cols-5 gap-1.5" data-label-size-presets>
                                    {LABEL_SIZE_PRESETS.map(preset => {
                                        const active = widthMm === preset.widthMm && heightMm === preset.heightMm;
                                        return <Button key={preset.key} type="button" size="sm" variant={active ? 'default' : 'outline'} aria-pressed={active} aria-label={`${preset.key}: ${preset.widthMm} × ${preset.heightMm} unidades`} onClick={() => applyPreset(preset)} className="h-auto min-h-11 min-w-0 flex-col gap-0 px-1 py-1" data-label-size-preset={preset.key}>
                                            <span className="text-sm font-semibold leading-tight">{preset.key}</span>
                                            <span className="text-[10px] font-normal leading-tight tabular-nums">{preset.widthMm}×{preset.heightMm}</span>
                                        </Button>;
                                    })}
                                </div>
                            </div>
                            <div className="grid grid-cols-3 items-start gap-2">
                                <label className="min-w-0 text-xs">Ancho<input aria-label="Ancho de la etiqueta en unidades" aria-describedby="label-size-hint" type="number" min={LABEL_WIDTH_RANGE.min} max={LABEL_WIDTH_RANGE.max} value={sizeDraft?.width ?? widthMm} onChange={event => typeSize('width', event.target.value)} onBlur={commitSize} onKeyDown={event => { if (event.key === 'Enter') commitSize(); }} className="mt-1 h-9 w-full min-w-0 rounded-md border bg-background px-2" data-label-width /></label>
                                <label className="min-w-0 text-xs">Alto<input aria-label="Alto de la etiqueta en unidades" aria-describedby="label-size-hint" type="number" min={LABEL_HEIGHT_RANGE.min} max={LABEL_HEIGHT_RANGE.max} value={sizeDraft?.height ?? heightMm} onChange={event => typeSize('height', event.target.value)} onBlur={commitSize} onKeyDown={event => { if (event.key === 'Enter') commitSize(); }} className="mt-1 h-9 w-full min-w-0 rounded-md border bg-background px-2" data-label-height /></label>
                                <label className="min-w-0 text-xs">Margen<input aria-label="Margen de la etiqueta en unidades" type="number" min="0" max={Math.max(0, Math.min(widthMm, heightMm) / 2 - 0.5)} step="0.5" value={labelMargin} onChange={event => changeMargin(Number(event.target.value))} className="mt-1 h-9 w-full min-w-0 rounded-md border bg-background px-2" /></label>
                            </div>
                            <p id="label-size-hint" className="text-xs text-muted-foreground" data-label-grid-size>Cuadrícula de {grid.columns} × {grid.rows} celdas de {units(grid.cellWidthMm)} × {units(grid.cellHeightMm)} unidades. Al cambiar el ancho o el alto se agregan o quitan celdas; las áreas conservan su tamaño.</p>
                            {sizeNotice && <p role="status" className="text-xs text-destructive" data-label-size-notice>{sizeNotice}</p>}
                            <label className="flex min-h-8 cursor-pointer items-center gap-2 text-xs" data-cut-marks><Switch checked={cutMarks} onCheckedChange={(value: boolean) => setCutMarks(value)} />Cruces de corte</label>
                            <div className="space-y-2 border-t pt-3" data-label-areas>
                                <h3 className="font-medium">Áreas de la etiqueta</h3>
                                <p className="text-xs text-muted-foreground">Arrastra sobre las celdas del lienzo para seleccionar un área y elige qué variable la ocupa en la pestaña <button type="button" className="underline underline-offset-2" onClick={() => setLeftTab('VARIABLES')}>Variables</button>.</p>
                                <label className="block text-xs">Densidad de cuadrícula<select value={gridDensity} onChange={event => changeDensity(Number(event.target.value))} className="mt-1 h-9 w-full rounded-md border bg-background px-2">{GRID_DENSITIES.map(density => {
                                    const option = labelGrid(widthMm, heightMm, { gridDensity: density, labelMargin: visibleLabelMargin, cellWidthMm, cellHeightMm });
                                    const tooMany = option.columns * option.rows > MAX_GRID_CELLS;
                                    return <option key={density} value={density} disabled={tooMany && density !== gridDensity}>{DENSITY_NAMES[density]} · {option.columns} × {option.rows}{tooMany ? ' · demasiadas celdas para esta medida' : ''}</option>;
                                })}</select></label>
                            </div>
                        </section>
                            </TabsContent>
                            <TabsContent value="VARIABLES" className="mt-3">
                        <section className="space-y-2 rounded-md border p-3" data-label-variables>
                            <h2 className="font-medium">Variables de contenido</h2>
                            {!selectedRange && <p className="text-xs text-muted-foreground">Selecciona celdas en el lienzo para asignarles una variable.</p>}
                            {/* ECOMM-142: Mi negocio, Producto, Códigos y General; desde la revisión del 2026-12-04, en acordeones. */}
                            <Accordion multiple value={variableGroups} onValueChange={value => setVariableGroups(value as string[])} data-label-variable-groups>
                                {LABEL_FIELD_GROUPS.filter(group => group.id !== 'GENERAL').map(group => <AccordionItem key={group.id} value={group.id}>
                                    <AccordionTrigger className="py-2.5">{group.label}</AccordionTrigger>
                                    <AccordionContent className="space-y-2 pb-3">
                                    <ul className="flex flex-wrap gap-1" data-label-field-list>{FIELDS.filter(field => field.group === group.id && !field.legacy).map(field => {
                                        const Icon = field.icon;
                                        const required = field.key === PICKING_QR_FIELD;
                                        // ECOMM-205: el código de barras también es obligatorio.
                                        const mandatory = required || field.key === BARCODE_FIELD;
                                        const pending = (required && !hasPickingQr) || (field.key === BARCODE_FIELD && !hasBarcode);
                                        // ECOMM-179: sin el dato en «Mi almacén», la variable se ve pero no se puede usar.
                                        const missing = missingBusinessData(field, business);
                                        // ECOMM-199: una al lado de otra según el ancho de su nombre.
                                        return <li key={field.key} className="min-w-0 max-w-full grow" title={missing ?? (mandatory ? `${field.description}. Obligatorio en toda plantilla.` : field.description)}><Button size="sm" variant={pending ? 'default' : 'secondary'} type="button" disabled={!selectedRange || Boolean(missing)} aria-describedby={missing ? `missing-${field.key}` : undefined} onClick={() => assign(field.key)} data-required-field={mandatory ? 'true' : undefined} data-missing-business={missing ? 'true' : undefined}
                                            className="h-auto min-h-8 w-full justify-start gap-1.5 whitespace-normal px-2 py-1.5 text-left"><Icon aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{field.label}</span>{mandatory && <span className="shrink-0 rounded-full bg-background/80 px-1.5 text-[10px] font-semibold uppercase text-foreground">Obligatorio</span>}</Button>{missing && <span id={`missing-${field.key}`} className="sr-only">{missing}</span>}</li>;
                                    })}</ul>
                                    {group.id === 'BUSINESS' && FIELDS.some(field => missingBusinessData(field, business)) && <p className="text-xs text-muted-foreground" data-missing-business-note>Las variables desactivadas necesitan su enlace en <Link className="underline" to="/my-warehouse">Mi almacén</Link>.</p>}
                                    </AccordionContent>
                                </AccordionItem>)}
                                <AccordionItem value="GENERAL">
                                    <AccordionTrigger className="py-2.5">General</AccordionTrigger>
                                    <AccordionContent className="space-y-2 pb-3">
                                    <div className="flex flex-wrap gap-2">
                                        <span title="Contenido escrito manualmente"><Button size="sm" variant="outline" type="button" disabled={!selectedRange} onClick={addText}><Type aria-hidden="true" className="mr-1 h-4 w-4" />Texto</Button></span>
                                        <span title="Logotipo u otra imagen permanente"><Button size="sm" variant="outline" type="button" disabled={!selectedRange} onClick={() => imageInput.current?.click()}><ImageIcon aria-hidden="true" className="mr-1 h-4 w-4" />Imagen</Button></span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1" data-label-icons>
                                        <span className="mr-1 flex items-center gap-1 text-xs text-muted-foreground"><Shapes className="h-4 w-4" aria-hidden="true" />Ícono</span>
                                        {LABEL_ICONS.map(item => { const Icon = item.icon; return <Button key={item.id} size="icon" variant="outline" type="button" title={item.label} aria-label={`Ícono ${item.label}`} disabled={!selectedRange} onClick={() => void addIcon(item.icon)}><Icon className="h-4 w-4" aria-hidden="true" /></Button>; })}
                                        <label className="ml-1 flex items-center gap-1 text-xs">Color<input type="color" value={iconColor} onChange={event => setIconColor(event.target.value)} className="h-8 w-10 rounded border p-0.5" /></label>
                                    </div>
                                    </AccordionContent>
                                </AccordionItem>
                            </Accordion>
                            <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={event => { addImage(event.target.files?.[0]); event.target.value = ''; }} />
                        </section>
                            </TabsContent>
                        </Tabs>
                    </div>

                    <section aria-label="Lienzo de la etiqueta" className="flex min-w-0 flex-col gap-2 border-b p-4 lg:min-h-0 lg:border-b-0" data-label-canvas-column>
                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2" data-label-zoom>
                            <p className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">Arrastra un área para moverla (o Alt + flechas). La rueda del mouse acerca y aleja; Supr quita el área elegida.</p>
                            <div className="flex flex-wrap items-center gap-1">
                                <Button type="button" size="icon" variant="outline" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!history.past.length} onClick={undo} data-label-undo><Undo2 className="h-4 w-4" aria-hidden="true" /></Button>
                                <Button type="button" size="icon" variant="outline" aria-label="Rehacer" title="Rehacer (Ctrl+Y)" disabled={!history.future.length} onClick={redo} data-label-redo><Redo2 className="h-4 w-4" aria-hidden="true" /></Button>
                                <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
                                <Button type="button" size="icon" variant="outline" aria-label="Editar área" title="Editar área" disabled={!selectedArea} onClick={() => editSelectedArea()} data-area-edit><Pencil className="h-4 w-4" aria-hidden="true" /></Button>
                                <Button type="button" size="icon" variant="outline" className="text-destructive" aria-label="Eliminar área" title="Eliminar área (Supr)" disabled={!selectedArea} onClick={removeSelectedArea} data-area-delete><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                                <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
                                <Button type="button" size="icon" variant="outline" aria-label="Alejar" disabled={zoom <= ZOOM_MIN} onClick={() => setZoom(current => Math.max(ZOOM_MIN, current - ZOOM_STEP))}><Minus className="h-4 w-4" aria-hidden="true" /></Button>
                                <span className="w-14 text-center text-sm tabular-nums" aria-live="polite">{zoom} %</span>
                                <Button type="button" size="icon" variant="outline" aria-label="Acercar" disabled={zoom >= ZOOM_MAX} onClick={() => setZoom(current => Math.min(ZOOM_MAX, current + ZOOM_STEP))}><Plus className="h-4 w-4" aria-hidden="true" /></Button>
                                <Button type="button" size="sm" variant="outline" disabled={zoom === 100} onClick={() => setZoom(100)}><Maximize className="mr-1 h-4 w-4" aria-hidden="true" />Ajustar</Button>
                            </div>
                        </div>
                        <div ref={setViewportElement} className="min-h-[18rem] flex-1 overflow-auto rounded-md border bg-slate-100 p-4 lg:min-h-0" data-label-canvas-viewport>
                            <div ref={element => { labelCanvas.current = element; setCanvasElement(element); }} className="relative mx-auto bg-white shadow" style={{ width: fitWidth ? `${Math.round(fitWidth * zoom / 100)}px` : '100%', aspectRatio: `${Math.max(1, widthMm)} / ${Math.max(1, heightMm)}` }}>{renderedLabel && <img src={renderedLabel} alt="Vista previa de la etiqueta" className="pointer-events-none absolute inset-0 h-full w-full" />}<div ref={gridRef} role="grid" aria-label="Cuadrícula de áreas de la etiqueta" className="absolute grid select-none" data-moving={movingId || undefined} style={{ touchAction: 'none', cursor: movingId ? 'grabbing' : undefined, left: `${grid.leftMm / Math.max(1, widthMm) * 100}%`, top: `${grid.topMm / Math.max(1, heightMm) * 100}%`, width: `${grid.columns * grid.cellWidthMm / Math.max(1, widthMm) * 100}%`, height: `${grid.rows * grid.cellHeightMm / Math.max(1, heightMm) * 100}%`, gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))` }} onPointerMove={event => {
                            if (!dragging && !moving.current) return;
                            const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-grid-cell]');
                            if (!target?.dataset.col || !target.dataset.row) return;
                            const point = { column: Number(target.dataset.col), row: Number(target.dataset.row) };
                            if (moving.current) dragArea(point); else extendSelection(point);
                        }}>
                        {Array.from({ length: grid.columns * grid.rows }, (_, index) => {
                            const point = { column: index % grid.columns, row: Math.floor(index / grid.columns) };
                            const area = areas.find(value => contains(value, point));
                            const isSelected = selectedRange && contains(selectedRange, point);
                            return <button key={index} type="button" data-grid-cell data-col={point.column} data-row={point.row} tabIndex={activeCell.column === point.column && activeCell.row === point.row ? 0 : -1} aria-label={`Columna ${point.column + 1}, fila ${point.row + 1}${area ? ` · ${areaName(area)}` : ''}`} title={area ? areaName(area) : undefined} onPointerDown={event => { event.preventDefault(); event.currentTarget.focus({ preventScroll: true }); setActiveCell(point); startSelection(point, true); }} onPointerEnter={() => extendSelection(point)} onKeyDown={event => handleCellKeyDown(event, point)} style={{ gridColumn: point.column + 1, gridRow: point.row + 1 }} className={`z-10 ${area && !movingId ? 'cursor-grab' : ''} ${!area ? `border border-slate-200/70 ${point.column % gridDensity === 0 ? 'border-l-slate-400/70' : ''} ${point.row % gridDensity === 0 ? 'border-t-slate-400/70' : ''}` : ''} ${isSelected && !selectedArea ? (selectionConflict ? 'bg-destructive/25 ring-2 ring-inset ring-destructive' : 'bg-blue-200/30 ring-2 ring-inset ring-primary') : ''}`} />;
                        })}
                        {!renderedLabel && areas.map(area => {
                            const box = areaContentBox(area, area.marginMm, area.paddingMm, grid);
                            const { outerWidth } = box;
                            const marginPx = Math.max(0, (outerWidth - box.borderWidth) / 2) * canvasScale;
                            const paddingPx = Math.max(0, (box.borderWidth - box.width) / 2) * canvasScale;
                            const sideways = area.rotation === 90 || area.rotation === 270;
                            const automaticFontPx = Math.max(7, Math.min(20, (sideways ? box.width : box.height) * 0.55)) * area.contentScale / 100;
                            const fontPx = (area.textSizeMm === null ? automaticFontPx : area.textSizeMm * SCALE) * canvasScale;
                            return <div key={area.id} className="pointer-events-none z-20 flex overflow-hidden leading-tight" style={{
                                gridColumn: `${area.fromColumn + 1} / ${area.toColumn + 2}`, gridRow: `${area.fromRow + 1} / ${area.toRow + 2}`,
                                margin: `${marginPx}px`, padding: `${paddingPx}px`, backgroundColor: area.backgroundColor,
                                border: area.borderStyle === 'none' || !area.borderWidthMm ? 'none' : `${area.borderWidthMm * SCALE * canvasScale}px ${area.borderStyle} ${area.borderColor}`,
                                color: area.textColor, fontFamily: area.fontFamily, fontWeight: area.fontWeight, fontStyle: area.fontStyle,
                                fontSize: `${fontPx}px`,
                                justifyContent: area.horizontalAlign === 'left' ? 'flex-start' : area.horizontalAlign === 'right' ? 'flex-end' : 'center',
                                alignItems: area.verticalAlign === 'top' ? 'flex-start' : area.verticalAlign === 'bottom' ? 'flex-end' : 'center',
                                textAlign: area.horizontalAlign,
                            }}><span className="inline-flex max-h-full max-w-full items-center justify-center" style={{ transform: `rotate(${area.rotation}deg)` }}>{areaPreview(area)}</span></div>;
                        })}
                        {/* ECOMM-199: un área sin dato de ejemplo muestra el nombre de su variable en vez de quedar en blanco. */}
                        {renderedLabel && areas.map(area => area.kind === 'field' && missingExample(area.field, example, area.link) ? <div key={`empty-${area.id}`} className="pointer-events-none z-20 flex min-h-0 min-w-0 items-center justify-center overflow-hidden p-0.5 text-center text-[10px] leading-tight text-slate-500" style={{ gridColumn: `${area.fromColumn + 1} / ${area.toColumn + 2}`, gridRow: `${area.fromRow + 1} / ${area.toRow + 2}` }} data-empty-example={area.field}>{FIELD_LABELS[area.field]}</div> : null)}
                        {selectedArea && <SelectedSpacing area={selectedArea} layout={grid} />}
                    </div>{cutMarks && <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible" viewBox={`0 0 ${Math.max(1, widthMm)} ${Math.max(1, heightMm)}`} preserveAspectRatio="none">{[0, Math.max(1, widthMm)].flatMap(x => [0, Math.max(1, heightMm)].map(y => <g key={`${x}-${y}`} stroke="#111827" strokeWidth="0.35"><line x1={x - 1.5} y1={y} x2={x + 1.5} y2={y} /><line x1={x} y1={y - 1.5} x2={x} y2={y + 1.5} /></g>))}</svg>}</div>
                        </div>
                        {/* ECOMM-199: alto fijo. Antes la leyenda aparecía al elegir un área, el lienzo perdía altura y la etiqueta se encogía. */}
                        <div className="shrink-0 space-y-1 lg:h-[3.75rem] lg:overflow-y-auto" data-label-canvas-notes>
                            {moveNotice ? <p role="status" className="text-xs text-destructive" data-move-notice>{moveNotice}</p>
                                : selectionConflict && !selectedArea ? <p role="status" className="text-xs text-destructive">La selección pisa un área ocupada: ahí no se puede colocar otra variable.</p>
                                : <p className={`text-xs text-muted-foreground ${selectedArea ? '' : 'invisible'}`}><span className="text-amber-600">■</span> Margen: espacio exterior al borde · <span className="text-sky-600">■</span> Padding: espacio entre el borde y el contenido</p>}
                            <p className="text-xs text-muted-foreground">Vista de ejemplo: {sampleQuery.isLoading ? 'cargando variante…' : sampleQuery.data ? `${sampleQuery.data.product.name} · ${sampleQuery.data.name}` : 'modelo de muestra con los datos de tu almacén (aún no tienes variantes).'}</p>
                            {needsBusinessLogo && example.businessLogo && example.businessLogo.status !== 'AVAILABLE' && <p role="status" className="text-xs text-amber-700 dark:text-amber-400">{logoNotice(example.businessLogo.status, example.businessLogo.candidates.length > 0)}</p>}
                        </div>
                    </section>

                    <aside id="label-editor-right" aria-label="Propiedades del área" className="min-w-0 space-y-4 p-4 lg:min-h-0 lg:overflow-y-auto lg:border-l" data-label-area-column data-collapsed={rightCollapsed || undefined}>
                        <div className={`hidden items-center gap-2 lg:flex ${rightCollapsed ? 'justify-center' : ''}`}>
                            <ColumnToggle side="right" collapsed={rightCollapsed} controls="label-editor-right" label="propiedades del área" onToggle={() => setRightCollapsed(value => !value)} />
                            {!rightCollapsed && <h2 className="text-sm font-medium">Propiedades del área</h2>}
                        </div>
                        <div className={`space-y-4 ${rightCollapsed ? 'lg:hidden' : ''}`}>
                        {!selectedArea && <div className="rounded-md border p-4 text-sm text-muted-foreground">Selecciona un área del lienzo para editarla.</div>}
                        {selectedArea && (
                            <AreaInspector
                                areaPanel={areaPanel}
                                selectedArea={selectedArea}
                                areaTab={areaTab}
                                setAreaTab={setAreaTab}
                                selectedTextSizing={selectedTextSizing}
                                replaceImageInput={replaceImageInput}
                                onReplaceSelectedImage={replaceSelectedImage}
                                onUpdateSelectedArea={updateSelectedArea}
                                onRemoveSelectedArea={removeSelectedArea}
                                onMoveSelectedArea={moveSelectedArea}
                                barcodeSize={barcodeSize.selected}
                                onGrowBarcode={growSelectedBarcode}
                            />
                        )}
                        </div>
                    </aside>
                </div>
                <DialogFooter className="shrink-0 flex-wrap gap-2 border-t px-6 py-3 sm:justify-between">
                    <p className={`min-w-0 flex-1 basis-64 text-xs ${hasPickingQr && hasBarcode && barcodeSize.error ? 'text-destructive' : 'text-muted-foreground'}`} data-editor-status>{!hasPickingQr ? 'No se puede guardar sin el QR de alistamiento.' : !hasBarcode ? 'No se puede guardar sin el código de barras.' : barcodeSize.error ? 'No se puede guardar: el código de barras es muy chico para una pistola 1D. Elige su área y pulsa «Agrandar al mínimo».' : 'Plantilla lista para guardar.'}</p>
                    <div className="flex flex-wrap gap-2">
                        {templateId && <Button disabled={busy} variant="destructive" onClick={() => setConfirmDeleteTemplate(true)}>Eliminar plantilla</Button>}
                        <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>Cerrar</Button>
                        <Button disabled={busy} onClick={requestSave}>Guardar plantilla</Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
        {/* ECOMM-223: lo que se acaba de imprimir; la página ya no tiene cajas. */}
        {printed && !reprint && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-600/50 bg-emerald-600/10 p-3 text-sm" data-printed-notice>
            <p className="min-w-0 flex-1 basis-72"><strong>{printed.labels === 1 ? '1 etiqueta registrada' : `${printed.labels} etiquetas registradas`}{printed.reprint ? ' como reimpresión' : ''}.</strong> Pégalas en las cajas y ubícalas desde su orden. Desde aquí ya no se pueden volver a imprimir.</p>
            <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" render={<Link to="/warehouse/receipts" search={(orderId ? { orden: orderId } : {}) as never} />}>{orderId ? 'Volver a la orden' : 'Ir a Recepción y perchas'}</Button>
                <Button size="sm" variant="ghost" onClick={() => setPrinted(null)}>Cerrar aviso</Button>
            </div>
        </div>}
        {reprint && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
            <p><strong>{reprintMode ? 'Reimpresión de QR de bodega.' : 'Etiquetas del ingreso de bodega.'}</strong> Se imprimen los QR vigentes de {reprintPairs === 1 ? 'su par' : `sus ${reprintPairs} pares`}{onlyReception ? ' sin percha' : ''}{reprints.length > 1 ? ` (${new Set(reprints.map(entry => entry.variantId)).size === 1 ? '1 variante' : `${new Set(reprints.map(entry => entry.variantId)).size} variantes`})` : ''}: no se crean códigos nuevos ni se suma stock. {previousPrintsText(batchPrints)} {reprintMode ? 'Al descargar o imprimir, la reimpresión queda registrada con tu usuario.' : 'Solo salen las cajas sin etiqueta impresa. Al descargar o imprimir quedan registradas con tu usuario y no se vuelven a imprimir.'} Elige la plantilla y pulsa «Vista previa».</p>
            {/* ECOMM-221: las cajas se eligen en Bodega; desde aquí se vuelve a su orden, ya etiquetada, para ubicarla. */}
            <Button size="sm" variant="outline" render={<Link to="/warehouse/receipts" search={(orderId ? { orden: orderId } : { pestana: 'ingresos' }) as never} />}>{orderId ? 'Volver a la orden' : 'Volver a los ingresos'}</Button>
        </div>}
        <LabelBatchGenerator
            fromWarehouse={reprints.length > 0}
            product={selectedProduct}
            labelsPerPair={labelsPerPair}
            setLabelsPerPair={setLabelsPerPair}
            variants={variants.data}
            variantsLoading={variants.isLoading}
            variantsError={variants.error}
            needsBusinessLogo={needsBusinessLogo}
            logoSellerId={logoSellerId}
            setLogoSellerId={setLogoSellerId}
            quantities={quantities}
            quantityMatrix={quantityMatrix}
            busy={busy}
            variantsFetching={variants.isFetching}
            onOpenPdfPreview={openPdfPreview}
        />
        <Dialog open={Boolean(previewRequest)} onOpenChange={open => { if (!open) setPreviewRequest(null); }}>
            <DialogContent className="flex h-[92vh] w-[96vw] flex-col sm:max-w-[1200px]">
                {/* ECOMM-206: «Descargar PDF» e «Imprimir» van en el encabezado; el espacio a la derecha es para la X del modal. */}
                <DialogHeader className="flex-row flex-wrap items-start justify-between gap-3 pr-10" data-preview-header>
                    <div className="min-w-0 flex-1 basis-72 space-y-1.5"><DialogTitle>Vista previa de etiquetas</DialogTitle><DialogDescription>Configura la hoja y comprueba cómo quedarán las etiquetas. Al descargar o imprimir quedan registradas y esta ventana se cierra.</DialogDescription></div>
                    <div className="flex flex-wrap gap-2" data-preview-actions>
                        <Button disabled={!pdfPreview || pdfBusy || sheetDirty} title={sheetDirty ? 'Aplica los cambios antes de descargar' : undefined} aria-busy={finishing === 'download' || undefined} onClick={() => void finishPdf('download')}><Download className="size-4" aria-hidden="true" />{finishing === 'download' ? 'Registrando…' : 'Descargar PDF'}</Button>
                        <Button disabled={!pdfPreview || pdfBusy || sheetDirty} title={sheetDirty ? 'Aplica los cambios antes de imprimir' : undefined} variant="outline" aria-busy={finishing === 'print' || undefined} onClick={() => void finishPdf('print')}><Printer className="size-4" aria-hidden="true" />{finishing === 'print' ? 'Registrando…' : 'Imprimir'}</Button>
                    </div>
                </DialogHeader>
                <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-4 lg:grid-cols-[250px_minmax(0,1fr)] lg:grid-rows-1">
                    <div className="flex max-h-72 min-h-0 flex-col text-sm lg:max-h-none" data-sheet-column>
                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
                        <label className="block">Tamaño de hoja<select value={sheetEdit.paper} onChange={event => updateSheetLayout({ paper: event.target.value as LabelSheetLayout['paper'] })} className="mt-1 h-9 w-full rounded-md border bg-background px-2"><option value="a4">A4</option><option value="a3">A3</option><option value="letter">Carta</option><option value="legal">Oficio / Legal</option></select></label>
                        <div className="grid grid-cols-2 gap-2">
                            <label>Columnas<input type="number" min="1" max={Math.max(1, previewMetrics?.limits.maxColumns ?? 20)} step="1" value={sheetEdit.columns} onChange={event => updateSheetLayout({ columns: Number(event.target.value) }, { columns: false, rows: automaticRows })} aria-describedby="sheet-barcode-limit" className="mt-1 h-9 w-full rounded-md border bg-background px-2" /></label>
                            <label>Filas<input type="number" min="1" max={Math.max(1, previewMetrics?.limits.maxRows ?? 20)} step="1" value={sheetEdit.rows} onChange={event => updateSheetLayout({ rows: Number(event.target.value) }, { columns: !manualColumns, rows: false })} aria-describedby="sheet-barcode-limit" className="mt-1 h-9 w-full rounded-md border bg-background px-2" /></label>
                        </div>
                        <div className="rounded-md border bg-muted/40 p-2 text-xs"><div className="flex items-center justify-between gap-2"><span>{automaticRows ? `Filas automáticas: ${sheetEdit.rows}` : 'Filas establecidas manualmente'}</span><Button type="button" size="sm" variant="outline" disabled={automaticRows} onClick={() => updateSheetLayout({}, { columns: !manualColumns, rows: true })}>Automáticas</Button></div><p className="mt-1 text-muted-foreground">La distribución inicial aproxima la proporción del lienzo y ocupa toda el área disponible de la hoja.</p></div>
                        {/* ECOMM-217: tope de la hoja para que el código de barras siga legible. */}
                        {previewMetrics && previewMetrics.barcodes.length > 0 && <div id="sheet-barcode-limit" className={`rounded-md border p-2 text-xs ${previewMetrics.error ? 'border-destructive/50 bg-destructive/10 text-destructive' : 'bg-background'}`} data-sheet-barcode>
                            <p className="font-medium">Código de barras</p>
                            {previewMetrics.error ? <p role="alert">{previewMetrics.error}</p> : <>
                                <p>Mide {previewMetrics.barcodes.map(sizeText).join(' y ')}. Lo lee una pistola 1D.</p>
                                <p className="mt-1 text-muted-foreground">Esta hoja admite hasta {previewMetrics.limits.maxColumns} {previewMetrics.limits.maxColumns === 1 ? 'columna' : 'columnas'} y {previewMetrics.limits.maxRows} {previewMetrics.limits.maxRows === 1 ? 'fila' : 'filas'}: cada etiqueta mide al menos {labelSizeText(previewMetrics.minimum)}.</p>
                            </>}
                        </div>}
                        <p role="status" className={sheetNotice ? 'rounded-md border border-amber-500/50 bg-amber-500/10 p-2 text-xs' : 'sr-only'} data-sheet-notice>{sheetNotice}</p>
                        <div><p className="font-medium">Márgenes de hoja (mm)</p><div className="mt-1 grid grid-cols-2 gap-2">{([['marginTopMm', 'Superior'], ['marginRightMm', 'Derecho'], ['marginBottomMm', 'Inferior'], ['marginLeftMm', 'Izquierdo']] as const).map(([key, label]) => <label key={key}>{label}<input type="number" min="0" max="100" step="1" value={sheetEdit[key]} onChange={event => updateSheetLayout({ [key]: Number(event.target.value) })} className="mt-1 h-9 w-full rounded-md border bg-background px-2" /></label>)}</div></div>
                        <p className="text-xs text-muted-foreground">Las etiquetas quedan contiguas. Si cambias filas o columnas, el diseño se adapta a la proporción de cada celda.</p>
                        {previewMetrics && <div className="rounded-md border bg-background p-2 text-xs"><p className="font-medium">Medida de cada etiqueta</p><p>{previewMetrics.labelWidthMm.toFixed(1)} × {previewMetrics.labelHeightMm.toFixed(1)} mm</p><p>{(previewMetrics.labelWidthMm / 10).toFixed(2)} × {(previewMetrics.labelHeightMm / 10).toFixed(2)} cm</p></div>}
                        <p className="text-xs">{labelsPerSheet} etiquetas por hoja · {totalLabels} en total{pdfPreview ? ` · ${pdfPreview.result.pages} páginas` : ''}{labelsPerSheet > 0 && totalLabels > labelsPerSheet && totalLabels % labelsPerSheet ? ` · última hoja: ${totalLabels % labelsPerSheet}` : ''}</p>
                    </div>
                    {/* ECOMM-179: los cambios de la hoja se aplican con este botón; antes el PDF se regeneraba con cada edición.
                        ECOMM-206: va en un pie fijo de la columna, siempre a la vista aunque la columna se desplace. */}
                    <div className="shrink-0 space-y-1 border-t bg-background pt-3" data-sheet-apply>
                        <Button type="button" className="w-full" disabled={!sheetDirty || pdfBusy || Boolean(previewMetrics?.error)} onClick={() => { setSheetNotice(''); setSheetLayout(sheetEdit); }}>Aplicar cambios</Button>
                        <p className="text-xs text-muted-foreground" aria-live="polite">{sheetDirty ? 'Hay cambios sin aplicar: la vista previa muestra la hoja anterior.' : 'La vista previa muestra esta hoja.'}</p>
                    </div>
                    </div>
                    <div className="flex min-h-0 flex-col overflow-hidden rounded-md border bg-muted/40">
                        {/* ECOMM-142: avance de la generación, que informa el Worker. */}
                        {pdfBusy && <div className="space-y-2 p-4 text-sm" data-label-progress>
                            <p>{!pdfProgress || pdfProgress.state === 'waiting' || pdfProgress.state === 'delayed' ? 'En cola para generar las etiquetas…' : pdfProgress.state === 'completed' ? 'Descargando la vista previa…' : `Generando ${totalLabels} etiquetas… ${pdfProgress.progress} %`}</p>
                            <div role="progressbar" aria-label="Avance de la generación de etiquetas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pdfProgress?.progress ?? 0} className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                <div className={`h-full rounded-full bg-primary transition-all ${!pdfProgress || pdfProgress.state === 'waiting' ? 'w-1/12 animate-pulse' : ''}`} style={pdfProgress && pdfProgress.state !== 'waiting' ? { width: `${Math.max(4, pdfProgress.progress)}%` } : undefined} />
                            </div>
                        </div>}
                        {pdfError && <p role="alert" className="p-4 text-sm text-destructive">{pdfError}</p>}
                        {pdfPreview && !pdfBusy && <iframe title="Vista previa del PDF de etiquetas" src={`${pdfPreview.url}#toolbar=0&navpanes=0`} className="min-h-0 w-full flex-1 bg-white" />}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
        <ConfirmDialog
            open={confirmDeleteTemplate}
            onOpenChange={setConfirmDeleteTemplate}
            title="Eliminar plantilla de etiquetas"
            description="¿Eliminar esta plantilla de etiquetas? Esta acción no se puede deshacer."
            confirmLabel={busy ? 'Eliminando…' : 'Eliminar plantilla'}
            variant="destructive"
            busy={busy}
            onConfirm={async () => {
                await removeTemplate();
                setConfirmDeleteTemplate(false);
            }}
        />
    </div>;
}
