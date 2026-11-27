import { Button } from '@vendure/dashboard';
import { useEffect, useRef, useState } from 'react';
import { createLocatingDecoder, detectionBox, formatsFor, toLuminance, type ScanKind, type ScanPoint } from './code-scan';

type NativeDetection = { rawValue: string; cornerPoints?: ScanPoint[]; boundingBox?: { x: number; y: number; width: number; height: number } };
type NativeDetector = { detect: (source: HTMLVideoElement) => Promise<NativeDetection[]> };
type NativeDetectorClass = { new (options: { formats: string[] }): NativeDetector; getSupportedFormats?: () => Promise<string[]> };
/** Lo que devuelve quien usa el lector: `true` si la lectura se validó, `false` si no correspondía. */
export type ScanOutcome = boolean | void;
type BoxState = 'tracking' | 'valid' | 'invalid';

/** Usa `BarcodeDetector` solo si el navegador admite todos los formatos pedidos (Chrome en Android). */
async function nativeDetector(kinds: readonly ScanKind[]): Promise<NativeDetector | undefined> {
    const Detector = (window as unknown as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
    if (!Detector) return undefined;
    try {
        const formats = formatsFor(kinds);
        const supported = Detector.getSupportedFormats ? await Detector.getSupportedFormats() : formats;
        return formats.every(format => supported.includes(format)) ? new Detector({ formats }) : undefined;
    } catch {
        return undefined;
    }
}

const BOX_COLORS: Record<BoxState, string> = { tracking: '#facc15', valid: '#22c55e', invalid: '#ef4444' };

/**
 * Lector con la cámara del celular o la computadora. Decodifica en el dispositivo; no envía imágenes.
 * `continuous` mantiene la cámara abierta para leer varias cajas seguidas (alistamiento).
 *
 * ECOMM-145: dibuja un recuadro que sigue al código detectado (amarillo mientras lee, verde si se validó, rojo si no
 * correspondía). Con `closeOnSuccess`, al validarse una lectura (`onCode` devuelve `true`) muestra el aviso y cierra la
 * cámara.
 */
export function CodeScanner({ onCode, kinds = ['qr', 'barcode'], continuous = false, closeOnSuccess = false, label = 'Escanear con la cámara', hint }: {
    onCode: (code: string) => ScanOutcome | Promise<ScanOutcome>;
    kinds?: ScanKind[];
    continuous?: boolean;
    closeOnSuccess?: boolean;
    label?: string;
    hint?: string;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const overlay = useRef<HTMLCanvasElement>(null);
    const callback = useRef(onCode);
    useEffect(() => { callback.current = onCode; }, [onCode]);
    const [enabled, setEnabled] = useState(false);
    const [error, setError] = useState('');
    const [last, setLast] = useState('');
    const [result, setResult] = useState<{ state: BoxState; text: string } | null>(null);
    const kindsKey = kinds.join(',');

    useEffect(() => {
        if (!enabled) return;
        let active = true;
        let stream: MediaStream | undefined;
        let frame = 0;
        let busy = false;
        let boxState: BoxState = 'tracking';
        let boxUntil = 0;
        let lastBox: ReturnType<typeof detectionBox> = null;
        let lastSeen = 0;
        const recent = new Map<string, number>();
        const draw = () => {
            const canvas = overlay.current;
            const source = video.current;
            if (!canvas || !source) return;
            const width = source.clientWidth, height = source.clientHeight;
            if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
            const context = canvas.getContext('2d');
            if (!context) return;
            context.clearRect(0, 0, width, height);
            // Sin detección reciente, el recuadro desaparece.
            if (!lastBox || performance.now() - lastSeen > 400) return;
            const color = BOX_COLORS[performance.now() < boxUntil ? boxState : 'tracking'];
            context.lineWidth = 4;
            context.strokeStyle = color;
            context.shadowColor = 'rgba(0,0,0,0.6)';
            context.shadowBlur = 6;
            const { x, y, width: w, height: h } = lastBox;
            const corner = Math.min(28, w / 3, h / 3);
            context.beginPath();
            for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) {
                context.moveTo(cx, cy + dy * corner); context.lineTo(cx, cy); context.lineTo(cx + dx * corner, cy);
            }
            context.stroke();
            context.globalAlpha = 0.12;
            context.fillStyle = color;
            context.fillRect(x, y, w, h);
            context.globalAlpha = 1;
        };
        const start = async () => {
            try {
                if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
                    throw new Error('La cámara solo se puede usar con el dashboard abierto por HTTPS (o en esta misma computadora con localhost).');
                }
                let detector = await nativeDetector(kinds);
                let decode = detector ? undefined : await createLocatingDecoder(kinds);
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d', { willReadFrequently: true });
                stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
                if (!active || !video.current) { stream.getTracks().forEach(track => track.stop()); return; }
                video.current.srcObject = stream;
                await video.current.play();
                let previous = 0;
                const tick = async () => {
                    if (!active || !video.current) return;
                    const source = video.current;
                    if (source.readyState >= 2 && performance.now() - previous >= 120) {
                        previous = performance.now();
                        let value: string | undefined;
                        let points: ScanPoint[] = [];
                        let size = { width: source.videoWidth, height: source.videoHeight };
                        if (detector) {
                            try {
                                const found = (await detector.detect(source))[0];
                                value = found?.rawValue;
                                points = found?.cornerPoints?.length ? found.cornerPoints
                                    : found?.boundingBox ? [{ x: found.boundingBox.x, y: found.boundingBox.y }, { x: found.boundingBox.x + found.boundingBox.width, y: found.boundingBox.y + found.boundingBox.height }] : [];
                            } catch { detector = undefined; decode = await createLocatingDecoder(kinds); }
                        }
                        if (!value && decode && context && source.videoWidth) {
                            // Los códigos de barras necesitan más resolución que el QR.
                            canvas.width = Math.min(kinds.includes('barcode') ? 1280 : 640, source.videoWidth);
                            canvas.height = Math.round(canvas.width * source.videoHeight / source.videoWidth);
                            context.drawImage(source, 0, 0, canvas.width, canvas.height);
                            const image = context.getImageData(0, 0, canvas.width, canvas.height);
                            const located = decode(toLuminance(image.data, image.width, image.height), image.width, image.height);
                            value = located?.text;
                            points = located?.points ?? [];
                            size = { width: canvas.width, height: canvas.height };
                        }
                        if (value && points.length) {
                            lastBox = detectionBox(points, size, { width: source.videoWidth, height: source.videoHeight }, { width: source.clientWidth, height: source.clientHeight }, detector ? 0.04 : 0.18);
                            lastSeen = performance.now();
                        }
                        const now = Date.now();
                        if (active && value && !busy && now - (recent.get(value) ?? 0) > 2500) {
                            recent.set(value, now);
                            navigator.vibrate?.(60);
                            setLast(value);
                            busy = true;
                            let outcome: ScanOutcome;
                            try { outcome = await callback.current(value); } catch { outcome = false; }
                            busy = false;
                            if (!active) return;
                            if (outcome === true || outcome === false) {
                                boxState = outcome ? 'valid' : 'invalid';
                                boxUntil = performance.now() + 900;
                                lastSeen = performance.now();
                                setResult({ state: boxState, text: outcome ? 'Validado' : 'No corresponde' });
                            }
                            if (outcome === true && closeOnSuccess) {
                                draw();
                                // Se deja ver el recuadro verde un momento y se cierra la cámara.
                                window.setTimeout(() => { if (active) setEnabled(false); }, 900);
                                return;
                            }
                            if (!continuous && outcome !== false) { setEnabled(false); return; }
                        }
                    }
                    draw();
                    frame = window.requestAnimationFrame(() => { void tick(); });
                };
                void tick();
            } catch (cause) {
                if (!active) return;
                const denied = cause instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(cause.name);
                setError(denied ? 'El permiso de cámara está bloqueado. Habilítalo en el navegador para este sitio.'
                    : cause instanceof Error && cause.message.startsWith('La cámara') ? cause.message
                    : 'No se pudo abrir la cámara. Revisa los permisos o usa un lector conectado.');
                setEnabled(false);
            }
        };
        void start();
        return () => { active = false; window.cancelAnimationFrame(frame); stream?.getTracks().forEach(track => track.stop()); };
    }, [enabled, continuous, closeOnSuccess, kindsKey]);

    return <div className="space-y-2">
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => { setError(''); setResult(null); setEnabled(!enabled); }}>
            {enabled ? 'Cerrar cámara' : label}
        </Button>
        {enabled && <div className="relative overflow-hidden rounded-md bg-black" data-code-scanner>
            <video ref={video} muted playsInline className="max-h-72 w-full object-contain" />
            <canvas ref={overlay} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" data-detection-overlay />
            {result && <span role="status" className={`absolute left-2 top-2 rounded px-2 py-1 text-xs font-semibold text-white ${result.state === 'valid' ? 'bg-green-600' : 'bg-red-600'}`}>{result.state === 'valid' ? '✓ ' : '✗ '}{result.text}</span>}
            <p className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 text-center text-xs text-white">{hint ?? (closeOnSuccess ? 'Apunta al QR de la caja: al validarse, la cámara se cierra' : continuous ? 'Apunta a cada caja; la cámara sigue abierta' : 'Apunta al código; el recuadro lo sigue')}</p>
        </div>}
        {last && <p role="status" className="break-all text-xs text-muted-foreground">Última lectura: <span className="font-mono">{last}</span></p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>;
}
