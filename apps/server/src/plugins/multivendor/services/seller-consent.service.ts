import { Injectable } from '@nestjs/common';
import { ID, RequestContext, TransactionalConnection, UserInputError } from '@vendure/core';
import { SellerConsent } from '../entities/seller-consent.entity';
import { consentEvidenceHash, LEGAL_DOCUMENTS, legalDocumentHash, SELLER_REGISTRATION_CONSENTS, type LegalDocumentCode } from '../legal/seller-legal-documents';
import type { LegalConsentInput } from '../types';

export type VerifiedConsent = { code: LegalDocumentCode; version: string; hash: string; clientAcceptedAt: Date | null };

const MISSING = 'Para registrar el taller debes aceptar los términos y condiciones, el tratamiento de datos personales y el acuerdo de uso de datos.';
const OUTDATED = 'Los documentos legales se actualizaron mientras completabas el registro. Recarga la página y vuelve a aceptarlos.';

/** ECOMM-134: aceptación de los documentos legales del registro de talleres y su evidencia. */
@Injectable()
export class SellerConsentService {
    constructor(private connection: TransactionalConnection) {}

    /** Documentos públicos para mostrarlos tal como se registrará su aceptación. */
    documents(codes: LegalDocumentCode[] = SELLER_REGISTRATION_CONSENTS) {
        return codes.map(code => ({ ...LEGAL_DOCUMENTS[code], hash: legalDocumentHash(LEGAL_DOCUMENTS[code]) }));
    }

    document(code: string) {
        return code in LEGAL_DOCUMENTS ? this.documents([code as LegalDocumentCode])[0] : null;
    }

    /**
     * Exige una aceptación de cada documento del registro, con la versión y la huella vigentes. Se valida antes de
     * crear nada, para que el taller no quede registrado sin su evidencia.
     */
    verify(consents: LegalConsentInput[] | null | undefined): VerifiedConsent[] {
        const list = consents ?? [];
        return SELLER_REGISTRATION_CONSENTS.map(code => {
            const given = list.find(consent => consent.code === code);
            if (!given || given.accepted !== true) throw new UserInputError(MISSING);
            const document = LEGAL_DOCUMENTS[code];
            const hash = legalDocumentHash(document);
            if (given.version !== document.version || given.hash !== hash) throw new UserInputError(OUTDATED);
            const clientAcceptedAt = given.acceptedAt ? new Date(given.acceptedAt) : null;
            const plausible = clientAcceptedAt && !Number.isNaN(clientAcceptedAt.getTime()) && Math.abs(Date.now() - clientAcceptedAt.getTime()) < 24 * 3_600_000;
            return { code, version: document.version, hash, clientAcceptedAt: plausible ? clientAcceptedAt : null };
        });
    }

    /** Guarda la evidencia de cada aceptación con la IP y el navegador de quien registró el taller. */
    async record(ctx: RequestContext, origin: RequestContext, sellerProfileId: ID, subject: { email: string; ruc: string }, consents: VerifiedConsent[]) {
        const acceptedAt = new Date();
        const request = origin.req;
        const ipAddress = (request?.ip ?? '').slice(0, 64) || null;
        const agent = request?.headers?.['user-agent'];
        const userAgent = (Array.isArray(agent) ? agent[0] : agent ?? '').slice(0, 500) || null;
        const rows = consents.map(consent => {
            const evidence = { documentHash: consent.hash, subjectEmail: subject.email, subjectRuc: subject.ruc, acceptedAt, clientAcceptedAt: consent.clientAcceptedAt, ipAddress, userAgent };
            return new SellerConsent({
                sellerProfileId: Number(sellerProfileId), documentCode: consent.code, documentVersion: consent.version,
                ...evidence, evidenceHash: consentEvidenceHash(evidence),
            });
        });
        return this.connection.getRepository(ctx, SellerConsent).save(rows);
    }

    /** Evidencia de un taller, con la comprobación de que su huella coincide con los datos guardados. */
    async forProfile(ctx: RequestContext, sellerProfileId: ID) {
        const rows = await this.connection.getRepository(ctx, SellerConsent).find({ where: { sellerProfileId: Number(sellerProfileId) }, order: { id: 'ASC' } });
        return rows.map(row => ({
            ...row,
            documentTitle: LEGAL_DOCUMENTS[row.documentCode as LegalDocumentCode]?.title ?? row.documentCode,
            verified: consentEvidenceHash({ documentHash: row.documentHash, subjectEmail: row.subjectEmail, subjectRuc: row.subjectRuc, acceptedAt: row.acceptedAt, clientAcceptedAt: row.clientAcceptedAt, ipAddress: row.ipAddress, userAgent: row.userAgent }) === row.evidenceHash.trim(),
        }));
    }
}
