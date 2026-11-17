import { Button } from '@vendure/dashboard';
import { useEffect, useRef, useState } from 'react';
import { createLuminanceDecoder, formatsFor, toLuminance, type ScanKind } from './code-scan';

type NativeDetector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> };
type NativeDetectorClass = { new (options: { formats: string[] }): NativeDetector; getSupportedFormats?: () => Promise<string[]> };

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

/**
 * Lector con la cámara del celular o la computadora. Decodifica en el dispositivo; no envía imágenes.
 * `continuous` mantiene la cámara abierta para leer varias cajas seguidas (alistamiento).
 */
export function CodeScanner({ onCode, kinds = ['qr', 'barcode'], continuous = false, label = 'Escanear con la cámara', hint }: {
    onCode: (code: string) => void;
    kinds?: ScanKind[];
    continuous?: boolean;
    label?: string;
    hint?: string;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const callback = useRef(onCode);
    useEffect(() => { callback.current = onCode; }, [onCode]);
    const [enabled, setEnabled] = useState(false);
    const [error, setError] = useState('');
    const [last, setLast] = useState('');
    const kindsKey = kinds.join(',');

    useEffect(() => {
        if (!enabled) return;
        let active = true;
        let stream: MediaStream | undefined;
        let frame = 0;
        const recent = new Map<string, number>();
        const start = async () => {
            try {
                if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
                    throw new Error('La cámara solo se puede usar con el dashboard abierto por HTTPS (o en esta misma computadora con localhost).');
                }
                let detector = await nativeDetector(kinds);
                let decode = detector ? undefined : await createLuminanceDecoder(kinds);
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
                        if (detector) {
                            try { value = (await detector.detect(source))[0]?.rawValue; }
                            catch { detector = undefined; decode = await createLuminanceDecoder(kinds); }
                        }
                        if (!value && decode && context && source.videoWidth) {
                            // Los códigos de barras necesitan más resolución que el QR.
                            canvas.width = Math.min(kinds.includes('barcode') ? 1280 : 640, source.videoWidth);
                            canvas.height = Math.round(canvas.width * source.videoHeight / source.videoWidth);
                            context.drawImage(source, 0, 0, canvas.width, canvas.height);
                            const image = context.getImageData(0, 0, canvas.width, canvas.height);
                            value = decode(toLuminance(image.data, image.width, image.height), image.width, image.height);
                        }
                        const now = Date.now();
                        if (active && value && now - (recent.get(value) ?? 0) > 2500) {
                            recent.set(value, now);
                            navigator.vibrate?.(60);
                            setLast(value);
                            callback.current(value);
                            if (!continuous) { setEnabled(false); return; }
                        }
                    }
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
    }, [enabled, continuous, kindsKey]);

    return <div className="space-y-2">
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => { setError(''); setEnabled(!enabled); }}>
            {enabled ? 'Cerrar cámara' : label}
        </Button>
        {enabled && <div className="relative overflow-hidden rounded-md bg-black">
            <video ref={video} muted playsInline className="max-h-72 w-full object-contain" />
            <div aria-hidden className="pointer-events-none absolute inset-x-[12%] inset-y-[22%] rounded-md border-2 border-white/80" />
            <p className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 text-center text-xs text-white">{hint ?? (continuous ? 'Apunta a cada caja; la cámara sigue abierta' : 'Apunta al código dentro del recuadro')}</p>
        </div>}
        {last && <p role="status" className="break-all text-xs text-muted-foreground">Última lectura: <span className="font-mono">{last}</span></p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>;
}
