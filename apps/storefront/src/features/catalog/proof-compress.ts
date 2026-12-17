import { PROOF_IMAGE_MAX_SIDE, PROOF_IMAGE_TARGET_BYTES, fitWithin } from "./proof-rules.mjs";

/** Calidades JPG que se prueban en cada tamaño, de mejor a menor. */
const QUALITIES = [0.75, 0.65, 0.55, 0.45];
/** Por debajo de este lado mayor el texto del comprobante deja de leerse: no se reduce más. */
const MIN_SIDE = 700;

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * ECOMM-192: comprime una foto o captura del comprobante en el navegador. Reduce el lado mayor a 1600 px y prueba
 * calidades JPG de mayor a menor hasta quedar en 300 KB; si no alcanza, reduce el tamaño un 20 % y repite. El fondo
 * transparente de una captura PNG queda blanco. Lanza un error si no se puede leer o no baja del peso.
 */
export async function compressProofImage(file: File): Promise<{ dataUrl: string; size: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    let { width, height } = fitWithin(bitmap.width, bitmap.height, PROOF_IMAGE_MAX_SIDE);
    const canvas = document.createElement("canvas");
    for (;;) {
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      for (const quality of QUALITIES) {
        const blob = await toBlob(canvas, quality);
        if (blob && blob.size <= PROOF_IMAGE_TARGET_BYTES) return { dataUrl: await toDataUrl(blob), size: blob.size };
      }
      if (Math.max(width, height) * 0.8 < MIN_SIDE) throw new Error("too-large");
      ({ width, height } = fitWithin(width, height, Math.round(Math.max(width, height) * 0.8)));
    }
  } finally {
    bitmap.close();
  }
}
