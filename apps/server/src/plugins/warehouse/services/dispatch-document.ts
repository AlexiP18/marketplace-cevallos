import { UserInputError } from '@vendure/core';

/**
 * ECOMM-141: documentos del despacho. Guía de remisión y guía de envío del transportista (ECOMM-146), en PDF o imagen, y
 * factura electrónica del SRI (PDF del RIDE o XML del comprobante). Se comprueba el contenido real del archivo, no solo el tipo declarado.
 */
export const DISPATCH_DOCUMENT_KINDS = ['GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'] as const;
export type DispatchDocumentKind = typeof DISPATCH_DOCUMENT_KINDS[number];
/** ECOMM-148: un documento de cada tipo por pedido (antes, hasta 6 en total). */
export const DISPATCH_DOCUMENT_LIMITS = { maxBytes: 1024 * 1024, perKind: 1 } as const;
export const DISPATCH_DOCUMENT_LABELS: Record<DispatchDocumentKind, string> = { GUIA_REMISION: 'Guía de remisión', GUIA_ENVIO: 'Guía de envío', FACTURA: 'Factura electrónica' };

const ALLOWED: Record<DispatchDocumentKind, string[]> = {
    GUIA_REMISION: ['application/pdf', 'image/png', 'image/jpeg'],
    // ECOMM-146: la guía que entrega el transportista (Servientrega, Tramaco…), en PDF o foto.
    GUIA_ENVIO: ['application/pdf', 'image/png', 'image/jpeg'],
    FACTURA: ['application/pdf', 'application/xml', 'text/xml'],
};
const EXTENSIONS: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'application/xml': 'xml', 'text/xml': 'xml' };

/**
 * ECOMM-180: los tres documentos son obligatorios para despachar. Devuelve el mensaje con los que faltan, o null si
 * están todos.
 */
export function missingDispatchDocuments(kinds: string[]): string | null {
    const missing = DISPATCH_DOCUMENT_KINDS.filter(kind => !kinds.includes(kind)).map(kind => DISPATCH_DOCUMENT_LABELS[kind].toLowerCase());
    if (!missing.length) return null;
    const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} y ${missing[missing.length - 1]}`;
    return `Adjunta ${missing.length === 1 ? 'la' : 'los documentos que faltan:'} ${list} antes de confirmar el despacho.`;
}

/** Valida el documento y devuelve su tipo, tamaño y un nombre de archivo limpio. */
export function validateDispatchDocument(input: { kind: string; fileName: string; file: string }) {
    if (!DISPATCH_DOCUMENT_KINDS.includes(input.kind as DispatchDocumentKind)) throw new UserInputError('Elige el tipo de documento: guía de remisión, guía de envío o factura electrónica.');
    const kind = input.kind as DispatchDocumentKind;
    const match = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(input.file ?? '');
    if (!match || !ALLOWED[kind].includes(match[1])) {
        throw new UserInputError(kind === 'FACTURA' ? 'La factura electrónica debe ser un PDF o el XML del SRI.' : `La ${DISPATCH_DOCUMENT_LABELS[kind].toLowerCase()} debe ser un PDF, PNG o JPG.`);
    }
    const mimeType = match[1];
    const bytes = Buffer.from(match[2], 'base64');
    if (!bytes.length || bytes.length > DISPATCH_DOCUMENT_LIMITS.maxBytes) throw new UserInputError('Cada documento admite hasta 1 MB.');
    const head = bytes.subarray(0, 64).toString('utf8').replace(/^﻿/, '').trimStart();
    const valid = mimeType === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-'
        : mimeType === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            : mimeType === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
                : head.startsWith('<?xml') || head.startsWith('<');
    if (!valid) throw new UserInputError('El contenido del archivo no corresponde a su formato.');
    const base = (input.fileName ?? '').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120)
        .replace(/\.[a-z0-9]{1,5}$/i, '') || DISPATCH_DOCUMENT_LABELS[kind].toLowerCase().replace(/\s+/g, '-');
    return { kind, mimeType, size: bytes.length, fileName: `${base}.${EXTENSIONS[mimeType]}` };
}
