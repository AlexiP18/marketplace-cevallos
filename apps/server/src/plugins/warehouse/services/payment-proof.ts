import { UserInputError } from "@vendure/core";
export function validatePaymentProof(
  input: {
    reference: string;
    institution: string;
    amount: number;
    file: string;
  },
  total: number,
) {
  if (
    input.reference.trim().length < 3 ||
    input.reference.length > 100 ||
    input.institution.trim().length < 3 ||
    input.institution.length > 150
  )
    throw new UserInputError("Referencia o entidad financiera inválida.");
  if (!Number.isSafeInteger(input.amount) || input.amount !== total)
    throw new UserInputError(
      "El importe debe coincidir con el total del pedido.",
    );
  const match =
    /^data:(image\/png|image\/jpeg|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      input.file,
    );
  if (!match || input.file.length > 720000)
    throw new UserInputError("Adjunta PNG, JPG o PDF de hasta 512 KB.");
  const bytes = Buffer.from(match[2], "base64");
  const valid =
    match[1] === "image/png"
      ? bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : match[1] === "image/jpeg"
        ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : bytes.subarray(0, 5).toString() === "%PDF-";
  if (!valid || bytes.length > 524288)
    throw new UserInputError("El contenido del archivo no corresponde al formato indicado.");
}
