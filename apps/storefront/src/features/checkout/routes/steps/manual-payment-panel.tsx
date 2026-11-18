"use client";

import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useStaleDeploymentHandler } from "@/platform/stale-deployment";
import { CheckCircle2, Clock3, ExternalLink, Landmark, Loader2, QrCode, XCircle } from "lucide-react";
import { safeHttpsUrl } from "@/features/seller/workshops/contact";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Price } from "@/features/pricing/price";
import { toIntlLocale } from "@/platform/i18n/locale-utils";
import { CopyButton } from "../../copy-button";
import { ProofUpload } from "@/features/catalog/proof-upload";
import type { ProofDraft } from "@/features/catalog/purchase";
import { captureSellerPayPalOrder, createSellerPayPalOrder, getPaymentInstructions, submitBankProof, type PaymentInstruction, type PaymentInstructionsResult } from "../actions";
import { PayPalButton } from "./paypal-button";

/**
 * Pago a cada taller tras reservar: por cada taller muestra el importe exacto de su parte y sus formas
 * de cobro. Con PayPal el pago queda confirmado al instante (el servidor lo verifica con PayPal); con QR
 * o transferencia se adjunta un comprobante que el despachador del taller valida en Bodega.
 */
export function ManualPaymentPanel({ jobId, onReservationLost }: { jobId: string; onReservationLost: () => void }) {
  const t = useTranslations("Checkout");
  const client = useQueryClient();
  const instructions = useQuery({
    queryKey: ["payment-instructions", jobId],
    queryFn: async () => {
      const result = await getPaymentInstructions(jobId);
      if (result.error) throw new Error(result.error);
      return result;
    },
  });

  if (instructions.isLoading) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-md border p-3 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" /> {t("loadingInstructions")}
      </p>
    );
  }
  if (instructions.error || !instructions.data?.instructions) {
    // Si la reserva venció o ya no está disponible, el comprador puede volver a reservar sin recargar la página.
    return (
      <div role="alert" className="space-y-3 rounded-md border border-destructive/40 p-3 text-sm">
        <p className="text-destructive">{instructions.error instanceof Error ? instructions.error.message : t("unexpectedError")}</p>
        <Button type="button" variant="outline" onClick={onReservationLost}>{t("reserveAgain")}</Button>
      </div>
    );
  }
  const { instructions: items = [], ...details } = instructions.data;
  const done = items.every((item) => item.paid || item.proofStatus === "PENDING" || item.proofStatus === "APPROVED");
  const allPaid = items.every((item) => item.paid);
  return (
    <section className="space-y-4" aria-label={t("manualInstructionsTitle")}>
      <div>
        <h3 className="font-semibold text-lg">{t("manualInstructionsTitle")}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("manualInstructionsHelp")}</p>
      </div>
      {items.map((item) => (
        <WorkshopPayment
          key={item.channelCode}
          jobId={jobId}
          instruction={item}
          details={details}
          onSent={() => client.invalidateQueries({ queryKey: ["payment-instructions", jobId] })}
        />
      ))}
      {done && (
        <p role="status" className="border border-primary p-4 text-sm">
          {allPaid ? t("allPaid") : t("allProofsSent")}
        </p>
      )}
    </section>
  );
}

type PaymentDetails = Omit<PaymentInstructionsResult, "instructions" | "error">;

/** Un dato de la cuenta, con botón para copiarlo si sirve para pegarlo en la app del banco. */
function TransferRow({ label, value, copy, mono }: { label: string; value: ReactNode; copy?: string; mono?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`flex min-w-0 items-center gap-2 text-right text-foreground ${mono ? "font-mono" : ""}`}>
        <span className="break-all">{value}</span>
        {copy && <CopyButton value={copy} label={label} />}
      </dd>
    </div>
  );
}

function WorkshopPayment({ jobId, instruction, details, onSent }: { jobId: string; instruction: PaymentInstruction; details: PaymentDetails; onSent: () => void }) {
  const t = useTranslations("Checkout");
  const handleStale = useStaleDeploymentHandler();
  const intlLocale = toIntlLocale(useLocale());
  const amountText = new Intl.NumberFormat(intlLocale, { style: "currency", currency: instruction.currencyCode }).format(instruction.amount / 100);
  const deadline = details.expiresAt ? new Intl.DateTimeFormat(intlLocale, { dateStyle: "long", timeStyle: "short", hourCycle: "h23" }).format(new Date(details.expiresAt)) : null;
  const [proof, setProof] = useState<ProofDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = instruction.proofStatus;
  const paid = instruction.paid;
  const canSend = !paid && (status === null || status === "REJECTED");

  async function send() {
    if (!proof || proof.reference.trim().length < 3 || proof.institution.trim().length < 3) {
      setError(t("proofRequired"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await submitBankProof(jobId, {
        channelCode: instruction.channelCode,
        reference: proof.reference,
        institution: proof.institution,
        amount: instruction.amount,
        file: proof.file,
      });
      setProof(null);
      onSent();
    } catch (cause) {
      if (handleStale(cause)) return;
      setError(cause instanceof Error ? cause.message : t("unexpectedError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{t("payTo", { workshop: instruction.workshop })}</p>
        <p className="font-mono text-lg font-bold">
          <Price value={instruction.amount} currencyCode={instruction.currencyCode} />
        </p>
      </div>
      {!instruction.acceptsManualPayment && !instruction.paypal && !paid && <p role="alert" className="text-sm text-destructive">{t("workshopNoManualPayment")}</p>}

      {paid && (
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" /> {t("workshopPaid")}</p>
      )}

      {!paid && instruction.paypal && (
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("payWithPayPal")}</p>
          {instruction.paypal.environment === "sandbox" && <p className="text-xs text-muted-foreground">{t("paypalSandboxNotice")}</p>}
          <PayPalButton
            config={{ clientId: instruction.paypal.clientId, currencyCode: instruction.currencyCode }}
            disabled={busy}
            createOrder={() => createSellerPayPalOrder(jobId, instruction.channelCode)}
            onApprove={async (paypalOrderId) => {
              setBusy(true);
              setError("");
              try {
                await captureSellerPayPalOrder(instruction.channelCode, paypalOrderId);
                onSent();
              } catch (cause) {
                if (handleStale(cause)) return;
                setError(cause instanceof Error ? cause.message : t("paypalError"));
              } finally {
                setBusy(false);
              }
            }}
            onError={setError}
          />
          {instruction.acceptsManualPayment && <p className="text-xs text-muted-foreground">{t("orPayManually")}</p>}
        </div>
      )}

      {!paid && instruction.wallets.length > 0 && (
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <QrCode className="h-4 w-4" aria-hidden="true" /> {t("scanQrTitle")}
          </p>
          <div className="flex flex-wrap gap-4">
            {instruction.wallets.map((wallet) => {
              // ECOMM-84: QR, enlace de pago que abre la app de la billetera, o ambos. El enlace se vuelve a validar aquí.
              const link = safeHttpsUrl(wallet.paymentUrl);
              return (
                <div key={wallet.wallet} className="flex w-48 flex-col items-center gap-2 text-center">
                  {wallet.qr && (
                    <img
                      src={wallet.qr.preview}
                      alt={t("qrAlt", { wallet: wallet.name, workshop: instruction.workshop })}
                      className="h-48 w-48 border bg-white object-contain p-2"
                    />
                  )}
                  <p className="text-sm font-medium">{wallet.name}</p>
                  {link && (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {t("payWithWallet", { wallet: wallet.name })}
                    </a>
                  )}
                  {link && <p className="break-all text-xs text-muted-foreground">{t("walletLinkHost", { host: new URL(link).hostname })}</p>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Transferencia bancaria (ECOMM-92): pasos, datos completos de la cuenta y botones para copiarlos. */}
      {!paid && instruction.bankAccount && (
        <section className="space-y-3 rounded-lg border bg-muted/30 p-3" aria-labelledby={`transfer-${instruction.channelCode}`}>
          <h4 id={`transfer-${instruction.channelCode}`} className="flex items-center gap-2 text-sm font-semibold">
            <Landmark className="h-4 w-4" aria-hidden="true" /> {t("bankTransferTitle")}
          </h4>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>{t("transferStepAmount", { amount: amountText, workshop: instruction.workshop })}</li>
            {details.orderCode && <li>{t("transferStepReference", { code: details.orderCode })}</li>}
            <li>{deadline ? t("transferStepProofBy", { deadline }) : t("transferStepProof")}</li>
          </ol>
          <dl className="divide-y rounded-md border bg-background text-sm">
            <TransferRow label={t("bankName")} value={instruction.bankAccount.bankName} />
            <TransferRow label={t("accountType")} value={t(instruction.bankAccount.accountType === "CORRIENTE" ? "accountChecking" : "accountSavings")} />
            <TransferRow label={t("accountNumber")} value={instruction.bankAccount.accountNumber} copy={instruction.bankAccount.accountNumber} mono />
            {instruction.bankAccount.accountHolderName && <TransferRow label={t("accountHolder")} value={instruction.bankAccount.accountHolderName} />}
            {instruction.bankAccount.accountHolderId && (
              <TransferRow label={t("accountHolderId")} value={instruction.bankAccount.accountHolderId} copy={instruction.bankAccount.accountHolderId} mono />
            )}
            <TransferRow label={t("transferAmount")} value={amountText} copy={(instruction.amount / 100).toFixed(2)} mono />
            {details.orderCode && <TransferRow label={t("transferReference")} value={details.orderCode} copy={details.orderCode} mono />}
          </dl>
        </section>
      )}

      {!paid && status === "PENDING" && (
        <p role="status" className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4" /> {t("proofStatusPending")}</p>
      )}
      {status === "APPROVED" && (
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" /> {t("proofStatusApproved")}</p>
      )}
      {!paid && status === "REJECTED" && (
        <p role="alert" className="flex items-center gap-2 text-sm text-destructive"><XCircle className="h-4 w-4" /> {t("proofStatusRejected")}</p>
      )}

      {/* Errores de PayPal o del comprobante: se muestran siempre, también en talleres que solo cobran con PayPal. */}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {canSend && instruction.acceptsManualPayment && (
        <div className="space-y-3">
          <ProofUpload proof={proof} setProof={setProof} title={t("proofForWorkshop", { workshop: instruction.workshop })} institutions={details.institutions} />
          <Button type="button" onClick={send} disabled={busy || !proof}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("proofSendWorkshop")}
          </Button>
        </div>
      )}
    </Card>
  );
}
