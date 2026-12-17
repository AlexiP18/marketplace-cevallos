/**
 * ECOMM-133: campos del comprobante que faltan o no cumplen, en el orden del formulario. Son las mismas reglas que
 * valida el servidor (`validatePaymentProof`): archivo, referencia de 3 a 100 caracteres y entidad de 3 a 150.
 */
export function proofProblems(proof) {
    const problems = [];
    if (!proof?.file) problems.push('file');
    const reference = String(proof?.reference ?? '').trim();
    if (reference.length < 3 || reference.length > 100) problems.push('reference');
    const institution = String(proof?.institution ?? '').trim();
    if (institution.length < 3 || institution.length > 150) problems.push('institution');
    return problems;
}

/** ECOMM-192: tope del servidor para el archivo que se envía (`validatePaymentProof`), unos 512 KB. */
export const PROOF_MAX_BYTES = 524288;
/** ECOMM-192: una foto o captura más grande se comprime en el navegador hasta este peso. */
export const PROOF_IMAGE_TARGET_BYTES = 300 * 1024;
/** ECOMM-192: lado mayor de la imagen comprimida; el texto de un comprobante sigue legible. */
export const PROOF_IMAGE_MAX_SIDE = 1600;
/** ECOMM-192: no se intenta comprimir una imagen de más de 20 MB (memoria del teléfono). */
export const PROOF_IMAGE_INPUT_MAX_BYTES = 20 * 1024 * 1024;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * ECOMM-192: qué hacer con los archivos elegidos o soltados. Se admite un solo comprobante. Un PDF se envía tal cual
 * hasta 512 KB. Una imagen PNG o JPG liviana se envía tal cual; una más pesada, o una WebP, se comprime a JPG.
 * Devuelve `too-many`, `type`, `pdf-too-large`, `image-too-large`, `keep` o `compress`.
 */
export function proofFilePlan(files) {
  const list = Array.from(files ?? []);
  if (list.length > 1) return 'too-many';
  const file = list[0];
  if (!file) return 'type';
  if (file.type === 'application/pdf') return file.size > PROOF_MAX_BYTES ? 'pdf-too-large' : 'keep';
  if (!IMAGE_TYPES.includes(file.type)) return 'type';
  if (file.size > PROOF_IMAGE_INPUT_MAX_BYTES) return 'image-too-large';
  return file.type !== 'image/webp' && file.size <= PROOF_IMAGE_TARGET_BYTES ? 'keep' : 'compress';
}

/** ECOMM-192: medidas que caben en `maxSide` sin deformar la imagen ni agrandarla. */
export function fitWithin(width, height, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** ECOMM-192: peso en KB para mostrar la compresión («1712 KB → 214 KB»). */
export const kilobytes = (bytes) => Math.max(1, Math.round(bytes / 1024));
