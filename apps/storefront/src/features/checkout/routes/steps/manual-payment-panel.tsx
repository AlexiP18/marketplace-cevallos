"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useStaleDeploymentHandler } from "@/platform/stale-deployment";
import { BadgePercent, CheckCircle2, ChevronDown, CircleDashed, Clock3, ExternalLink, Globe, Hourglass, Info, Landmark, LifeBuoy, Loader2, QrCode, Store, TicketPercent, XCircle } from "lucide-react";
import { safeHttpsUrl } from "@/features/seller/workshops/contact";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Price } from "@/features/pricing/price";
import { toIntlLocale } from "@/platform/i18n/locale-utils";
import { CopyButton } from "../../copy-button";
import { ProofUpload } from "@/features/catalog/proof-upload";
import type { ProofDraft } from "@/features/catalog/purchase";
import { proofProblems } from "@/features/catalog/proof-rules.mjs";
import { isNavigationSignal } from "../../navigation-signal.mjs";
import { captureSellerPayPalOrder, createSellerPayPalOrder, getPaymentInstructions, setWorkshopCoupon, submitBankProof, type PaymentInstruction, type PaymentInstructionsResult } from "../actions";
import { PayPalButton } from "./paypal-button";
import { Link, useRouter } from "@/platform/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { playFeedback } from "@/features/shopping/preferences";
import { initialPaymentTab, nextPaymentPanel, retryNoticeKey, workshopPaymentStatus, type WorkshopPaymentKind, type WorkshopPaymentStatus } from "../../payment-choice.mjs";
import { Accordion, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tooltip } from "@/components/ui/tooltip";
import { whatsappPayHref, WhatsappGlyph, WhatsappPayLink, WhatsappQuickLink } from "../../whatsapp-pay-link";

/**
 * Pago a cada taller tras reservar: por cada taller muestra el importe exacto de su parte y sus formas
 * de cobro. Con PayPal el pago queda confirmado al instante (el servidor lo verifica con PayPal); con QR
 * o transferencia se adjunta un comprobante que el despachador del taller valida en Bodega.
 *
 * ECOMM-131: en el checkout llega `jobId` (la reserva recién hecha); en «Mis pedidos», `orderCode`. Una vez conocido
 * el código, todo se hace sobre ese pedido, porque deja de ser el carrito al pagar o enviar cada comprobante.
 */
export function ManualPaymentPanel({ jobId = "", orderCode, kind, kinds = {}, onReservationLost, variant = "checkout", paymentSent = false }: {
  jobId?: string; orderCode?: string; kind?: WorkshopPaymentKind | null; onReservationLost?: () => void;
  /** ECOMM-156: medio elegido para cada taller (código de su canal); manda sobre `kind`. */
  kinds?: Record<string, WorkshopPaymentKind>;
  /** ECOMM-140: en «Mis pedidos», con todo enviado o pagado solo se muestra el estado del pago de cada taller. */
  variant?: "checkout" | "order";
  /** El comprador viene de enviar su último comprobante (`?pago=enviado`). */
  paymentSent?: boolean;
}) {
  const t = useTranslations("Checkout");
  const client = useQueryClient();
  const router = useRouter();
  const queryKey = ["payment-instructions", jobId || orderCode];
  // ECOMM-167: acordeón abierto; sin elección, el del primer taller con algo por hacer (ECOMM-161).
  const [openPanel, setOpenPanel] = useState<string | null>(null);
  const instructions = useQuery({
    queryKey,
    queryFn: async () => {
      const known = orderCode ?? client.getQueryData<PaymentInstructionsResult>(queryKey)?.orderCode ?? null;
      const result = await getPaymentInstructions(jobId, known);
      if (result.error) throw new Error(result.error);
      return result;
    },
    // ECOMM-164: mientras un taller revisa un comprobante, se vuelve a consultar para enterarse de su decisión sin recargar.
    refetchInterval: (query) => (query.state.data?.instructions?.some((item) => item.proofStatus === "PENDING") ? 20_000 : false),
  });
  // ECOMM-164: comprobantes rechazados con la reserva retenida que el comprador aún no vio en el modal.
  const retries = (instructions.data?.instructions ?? []).filter((item) => !item.paid && item.proofStatus === "REJECTED" && item.proofReason);
  const [seenRetries, setSeenRetries] = useState<string[] | null>(null);
  useEffect(() => {
    try { setSeenRetries(JSON.parse(localStorage.getItem("calzarte:proof-retry") ?? "[]")); } catch { setSeenRetries([]); }
  }, []);
  const pendingRetries = seenRetries === null ? [] : retries.filter((item) => !seenRetries.includes(retryNoticeKey(item)));
  // ECOMM-167: al pagar a un taller o enviar su comprobante, se abre el acordeón del siguiente taller con algo por hacer.
  const loaded = instructions.data?.instructions ?? [];
  const statusKey = loaded.map((item) => `${item.channelCode}:${workshopPaymentStatus(item)}`).join("|");
  const previousStatus = useRef<Record<string, WorkshopPaymentStatus> | null>(null);
  useEffect(() => {
    const now = Object.fromEntries(loaded.map((item) => [item.channelCode, workshopPaymentStatus(item)])) as Record<string, WorkshopPaymentStatus>;
    const before = previousStatus.current;
    previousStatus.current = now;
    if (!before || loaded.length < 2) return;
    const finished = loaded.find((item) => ["due", "rejected"].includes(before[item.channelCode]) && ["review", "paid"].includes(now[item.channelCode]));
    if (!finished) return;
    const next = nextPaymentPanel(loaded, finished.channelCode);
    if (!next) return;
    setOpenPanel(next);
    window.setTimeout(() => document.querySelector(`[data-payment-panel="${CSS.escape(next)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
    // `statusKey` resume los estados de `loaded`: el efecto corre solo cuando cambia alguno.
  }, [statusKey]);
  const closeRetries = (focus?: string) => {
    const next = [...(seenRetries ?? []), ...pendingRetries.map(retryNoticeKey)].slice(-50);
    setSeenRetries(next);
    try { localStorage.setItem("calzarte:proof-retry", JSON.stringify(next)); } catch { /* sin almacenamiento: se vuelve a mostrar */ }
    if (focus) {
      setOpenPanel(focus);
      // Tras cerrar el modal, el bloque del taller queda a la vista para volver a ingresar los datos de pago.
      window.setTimeout(() => document.querySelector(`[data-workshop-payment="${CSS.escape(focus)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    }
  };

  if (instructions.isLoading) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-md border p-3 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t("loadingInstructions")}
      </p>
    );
  }
  // ECOMM-140: en «Mis pedidos» un pedido sin reserva vigente (vencido o cancelado) no tiene nada que pagar aquí.
  if (variant === "order" && (instructions.error || !instructions.data?.instructions)) return null;
  if (instructions.error || !instructions.data?.instructions) {
    // Si la reserva venció o ya no está disponible, el comprador puede volver a reservar sin recargar la página.
    return (
      <div role="alert" className="space-y-3 rounded-md border border-destructive/40 p-3 text-sm">
        <p className="text-destructive">{instructions.error instanceof Error ? instructions.error.message : t("unexpectedError")}</p>
        {onReservationLost && <Button type="button" variant="outline" onClick={onReservationLost}>{t("reserveAgain")}</Button>}
      </div>
    );
  }
  const { instructions: items = [], ...details } = instructions.data;
  const done = items.every((item) => item.paid || item.proofStatus === "PENDING" || item.proofStatus === "APPROVED");
  const allPaid = items.every((item) => item.paid);
  if (variant === "order" && done && items.length) return <OrderPaymentStatus items={items} allPaid={allPaid} paymentSent={paymentSent} />;
  const activePanel = openPanel !== null && (openPanel === "" || items.some((item) => item.channelCode === openPanel)) ? openPanel : initialPaymentTab(items);
  const renderPayment = (item: PaymentInstruction) => (
    <WorkshopPayment
      key={item.channelCode}
      jobId={jobId}
      orderCode={orderCode ?? details.orderCode ?? null}
      instruction={item}
      details={details}
      kind={kinds[item.channelCode] ?? kind ?? null}
      onSent={() => client.invalidateQueries({ queryKey })}
      onCouponChanged={() => { void client.invalidateQueries({ queryKey }); void client.invalidateQueries({ queryKey: ["catalog-cart"] }); router.refresh(); }}
    />
  );
  // ECOMM-123: «cada taller» solo con varios talleres.
  const title = items.length > 1 ? t("manualInstructionsTitle") : t("payToSingleTitle", { workshop: items[0]?.workshop ?? "" });
  return (
    <section className="space-y-4" aria-label={title}>
      <ProofRetryDialog items={pendingRetries} onClose={closeRetries} />
      <div>
        <h3 className="font-semibold text-lg">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t(kind && !Object.keys(kinds).length ? `payStepHelp.${kind}` : "manualInstructionsHelp")}</p>
      </div>
      {items.length > 1 ? (
        // ECOMM-167: un acordeón por taller con su nombre y su estado en el encabezado (antes, pestañas: ECOMM-161). Los
        // paneles siguen montados al cerrarse, para no perder un comprobante a medias.
        <Accordion value={activePanel ? [activePanel] : []} onValueChange={(value) => setOpenPanel(String(value[0] ?? ""))} className="space-y-3" aria-label={t("paymentTabsLabel")} data-payment-accordion>
          {items.map((item) => {
            const status = workshopPaymentStatus(item);
            return (
              <AccordionItem key={item.channelCode} value={item.channelCode} className="scroll-mt-32 rounded-xl border bg-background px-4 not-last:border-b" data-payment-panel={item.channelCode}>
                <AccordionTrigger className="items-center gap-3 py-3 hover:no-underline" data-payment-trigger={item.channelCode}>
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="flex min-w-0 items-center gap-2 text-base font-semibold">
                      <Store className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">{item.workshop}</span>
                    </span>
                    <Tooltip content={t(`paymentStatusHint.${status}`, { workshop: item.workshop })}>
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`} data-payment-status={status}>
                        {STATUS_ICONS[status]}{t(`paymentStatus.${status}`)}
                      </span>
                    </Tooltip>
                    <span className="ml-auto font-mono text-sm font-semibold tabular-nums"><Price value={item.amount} currencyCode={item.currencyCode} /></span>
                  </span>
                </AccordionTrigger>
                <AccordionPrimitive.Panel keepMounted className="overflow-hidden data-open:animate-accordion-down data-closed:animate-accordion-up motion-reduce:animate-none">
                  <div className="space-y-3 pb-4">
                    <p className="flex items-start gap-2 text-sm text-muted-foreground" data-payment-status-hint>
                      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{t(`paymentStatusHint.${status}`, { workshop: item.workshop })}
                    </p>
                    {renderPayment(item)}
                  </div>
                </AccordionPrimitive.Panel>
              </AccordionItem>
            );
          })}
        </Accordion>
      ) : items.map(renderPayment)}
      {done && (
        <div role="status" className="space-y-3 border border-primary p-4 text-sm">
          {/* ECOMM-133: el aviso de «todos los talleres» solo tiene sentido con varios; con uno basta el estado de su tarjeta. */}
          {items.length > 1 && <p>{allPaid ? t("allPaid") : t("allProofsSent")}</p>}
          {/* ECOMM-131: el pedido ya no es el carrito; se puede seguir comprando mientras el taller revisa. */}
          <p className="text-muted-foreground">{t("keepShoppingWhileReview")}</p>
          <Button render={<Link href="/" />} nativeButton={false} variant="outline">{t("keepShopping")}</Button>
        </div>
      )}
    </section>
  );
}

type PaymentDetails = Omit<PaymentInstructionsResult, "instructions" | "error">;

/** ECOMM-161: color e icono de cada estado del pago (el texto del badge dice el estado; el color no es la única pista). */
const STATUS_STYLES: Record<WorkshopPaymentStatus, string> = {
  due: "border-amber-500/40 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200",
  review: "border-sky-500/40 bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200",
  paid: "border-emerald-600/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
  rejected: "border-destructive/40 bg-destructive/10 text-destructive",
};
const STATUS_ICONS: Record<WorkshopPaymentStatus, ReactNode> = {
  due: <CircleDashed className="size-3.5" aria-hidden="true" />,
  review: <Clock3 className="size-3.5" aria-hidden="true" />,
  paid: <CheckCircle2 className="size-3.5" aria-hidden="true" />,
  rejected: <XCircle className="size-3.5" aria-hidden="true" />,
};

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

/**
 * ECOMM-157: cupón del taller. Se aplica antes de pagar o enviar el comprobante: baja el importe a pagar a ese taller
 * (el descuento va a cada producto del cupón). Con el cupón aplicado, se puede quitar.
 */
/**
 * ECOMM-191: viñeta que despliega el cupón o el WhatsApp del taller. Botón de divulgación (`aria-expanded`), de 40 px de
 * alto; con un cupón aplicado muestra el código en verde.
 */
function ExtraPill({ id, open, onToggle, icon, label, applied = false, whatsapp = false }: { id: string; open: boolean; onToggle: () => void; icon: ReactNode; label: string; applied?: boolean; whatsapp?: boolean }) {
  const tone = whatsapp
    ? "border-[#0E6F3A]/50 text-[#0E6F3A] hover:bg-[#0E6F3A]/10 dark:text-emerald-300"
    : applied
      ? "border-emerald-600/60 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
      : "border-border text-foreground hover:bg-accent";
  return (
    <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} data-extra-pill={id}
      className={`inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${tone} ${open ? "ring-2 ring-primary/30" : ""}`}>
      {icon}
      <span className="min-w-0 truncate">{label}</span>
      <ChevronDown className={`size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
    </button>
  );
}

function WorkshopCoupon({ instruction, orderCode, onChanged }: { instruction: PaymentInstruction; orderCode: string | null; onChanged: () => void }) {
  const t = useTranslations("Checkout");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const applied = instruction.couponCodes ?? [];
  async function run(couponCode: string, remove = false) {
    setBusy(true); setError("");
    const result = await setWorkshopCoupon({ channelCode: instruction.channelCode, couponCode, remove }, orderCode);
    setBusy(false);
    if (result.error) { playFeedback("error"); setError(result.error.replace(/^GraphQL Request Error:\s*/i, "")); return; }
    playFeedback("success");
    setCode("");
    onChanged();
  }
  return (
    <div className="space-y-2 rounded-xl border border-dashed p-3" data-workshop-coupon={instruction.channelCode}>
      {applied.map((item) => (
        <p key={item} className="flex flex-wrap items-center justify-between gap-2 text-sm" role="status">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400"><TicketPercent className="size-4" aria-hidden="true" />{t("couponApplied", { code: item })}
            {instruction.discount < 0 && <span className="font-normal"> · <Price value={instruction.discount} currencyCode={instruction.currencyCode} /></span>}
          </span>
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void run(item, true)}>{t("couponRemove")}</Button>
        </p>
      ))}
      {/* ECOMM-167: el campo del cupón queda abierto desde el inicio (antes se abría al pulsar la pregunta). */}
      {!applied.length && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); if (code.trim() && !busy) void run(code.trim()); }}>
          <label className="min-w-40 flex-1 text-sm">
            <span className="flex items-center gap-1.5 font-medium"><TicketPercent className="size-4 text-primary" aria-hidden="true" />{t("couponAsk", { workshop: instruction.workshop })}</span>
            <Input className="mt-1 font-mono uppercase" value={code} maxLength={30} autoComplete="off" placeholder={t("couponPlaceholder")} onChange={(event) => { setCode(event.target.value.toUpperCase()); setError(""); }}
              aria-invalid={Boolean(error) || undefined} aria-describedby={error ? `coupon-error-${instruction.channelCode}` : undefined} />
          </label>
          <Button type="submit" variant="outline" disabled={busy || !code.trim()}>{busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}{t("couponApply")}</Button>
        </form>
      )}
      {error && <p id={`coupon-error-${instruction.channelCode}`} role="alert" className="text-sm text-destructive">{error}</p>}
      <p className="text-xs text-muted-foreground">{t("couponHint")}</p>
    </div>
  );
}

function WorkshopPayment({ jobId, orderCode, instruction, details, kind, onSent, onCouponChanged }: { jobId: string; orderCode: string | null; instruction: PaymentInstruction; details: PaymentDetails; kind: WorkshopPaymentKind | null; onSent: () => void; onCouponChanged: () => void }) {
  const t = useTranslations("Checkout");
  const handleStale = useStaleDeploymentHandler();
  const intlLocale = toIntlLocale(useLocale());
  const amountText = new Intl.NumberFormat(intlLocale, { style: "currency", currency: instruction.currencyCode }).format(instruction.amount / 100);
  const deadline = details.expiresAt ? new Intl.DateTimeFormat(intlLocale, { dateStyle: "long", timeStyle: "short", hourCycle: "h23" }).format(new Date(details.expiresAt)) : null;
  const [proof, setProof] = useState<ProofDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // ECOMM-133: cada campo del comprobante muestra su propio error, junto al campo.
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"file" | "reference" | "institution", true>>>({});
  // ECOMM-191: viñeta abierta («Cupón» o «WhatsApp y preguntas»); cerradas al inicio y una a la vez.
  const [extra, setExtra] = useState<"coupon" | "whatsapp" | null>(null);
  const status = instruction.proofStatus;
  const paid = instruction.paid;
  const canSend = !paid && (status === null || status === "REJECTED");
  // ECOMM-140: con el comprobante en revisión o aprobado ya no se ofrecen los medios de pago; solo su estado.
  const showOptions = canSend;
  const offered: WorkshopPaymentKind[] = [
    ...(instruction.paypal ? ["paypal" as const] : []),
    ...(instruction.wallets.length ? ["wallet" as const] : []),
    ...(instruction.bankAccount ? ["transfer" as const] : []),
  ];
  // ECOMM-123: solo el medio elegido en «Medio de pago»; si el taller ya no lo ofrece, se muestran los que tenga.
  const options = kind && offered.includes(kind) ? [kind] : offered;
  const methodName = t(`paymentKind.${kind && offered.includes(kind) ? kind : offered[0] ?? "transfer"}`);
  const whatsapp = whatsappPayHref(instruction.whatsapp, t("whatsappPayMessage", { workshop: instruction.workshop, code: details.orderCode ?? "", amount: amountText, method: methodName }));
  // ECOMM-153: pedidos rápidos al taller con el mensaje ya escrito.
  const quickVars = { workshop: instruction.workshop, code: details.orderCode ?? "", amount: amountText, deadline: deadline ?? "" };
  const quickLinks = [
    { key: "moreTime", icon: <Hourglass className="size-4" aria-hidden="true" />, message: t(deadline ? "whatsappMoreTimeMessage" : "whatsappMoreTimeMessageNoDeadline", quickVars) },
    { key: "discount", icon: <BadgePercent className="size-4" aria-hidden="true" />, message: t("whatsappDiscountMessage", quickVars) },
    { key: "help", icon: <LifeBuoy className="size-4" aria-hidden="true" />, message: t("whatsappHelpMessage", quickVars) },
  ].map((item) => ({ ...item, href: whatsappPayHref(instruction.whatsapp, item.message) })).filter((item): item is typeof item & { href: string } => !!item.href);

  async function send() {
    const problems = proofProblems(proof) as ("file" | "reference" | "institution")[];
    setFieldErrors(Object.fromEntries(problems.map((problem) => [problem, true])));
    if (problems.length || !proof) {
      playFeedback("error");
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
      }, orderCode);
      setProof(null);
      playFeedback("success");
      // ECOMM-167: tras un rechazo con la reserva retenida, el comprobante nuevo vuelve a revisión; se avisa arriba a la derecha.
      if (status === "REJECTED") {
        toast.info(t("proofResentTitle"), { description: t("proofResentBody", { workshop: instruction.workshop }), position: "top-right", duration: 8000 });
      }
      onSent();
    } catch (cause) {
      // ECOMM-177: con el último comprobante, el servidor lleva al pedido y Next.js ya está navegando; antes se mostraba
      // «NEXT_REDIRECT» como error.
      if (isNavigationSignal(cause)) {
        playFeedback("success");
        return;
      }
      if (handleStale(cause)) return;
      playFeedback("error");
      setError(cause instanceof Error ? cause.message : t("unexpectedError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="scroll-mt-32 space-y-4 p-4" data-workshop-payment={instruction.channelCode}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{t("payTo", { workshop: instruction.workshop })}</p>
        <p className="font-mono text-lg font-bold tabular-nums">
          <Price value={instruction.amount} currencyCode={instruction.currencyCode} />
        </p>
      </div>
      {/* ECOMM-191: el cupón y el WhatsApp se despliegan desde dos viñetas, cerradas al inicio, para no ocupar espacio. */}
      {(canSend || (whatsapp && showOptions)) && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("workshopExtrasLabel", { workshop: instruction.workshop })} data-workshop-extras={instruction.channelCode}>
          {canSend && (
            <ExtraPill id={`${instruction.channelCode}-coupon`} open={extra === "coupon"} onToggle={() => setExtra(extra === "coupon" ? null : "coupon")}
              icon={<TicketPercent className="size-4" aria-hidden="true" />} applied={Boolean(instruction.couponCodes?.length)}
              label={instruction.couponCodes?.length ? t("couponPillApplied", { code: instruction.couponCodes.join(", ") }) : t("couponPill")} />
          )}
          {whatsapp && showOptions && (
            <ExtraPill id={`${instruction.channelCode}-whatsapp`} open={extra === "whatsapp"} onToggle={() => setExtra(extra === "whatsapp" ? null : "whatsapp")}
              icon={<WhatsappGlyph className="size-4" />} whatsapp label={t("whatsappPill")} />
          )}
        </div>
      )}
      {/* ECOMM-157: cupón del taller, mientras esa parte sigue sin pagar ni con comprobante enviado. ECOMM-161: junto al
          importe de ese taller. ECOMM-191: dentro de su viñeta; sigue montado al cerrarse para no perder lo escrito. */}
      {canSend && (
        <div id={`${instruction.channelCode}-coupon`} hidden={extra !== "coupon"} data-extra-panel="coupon">
          <WorkshopCoupon instruction={instruction} orderCode={orderCode} onChanged={onCouponChanged} />
        </div>
      )}
      {!instruction.acceptsManualPayment && !instruction.paypal && !paid && <p role="alert" className="text-sm text-destructive">{t("workshopNoManualPayment")}</p>}

      {/* ECOMM-123: coordinar el pago y la entrega con el taller por WhatsApp (app en el celular, WhatsApp Web en la computadora). */}
      {whatsapp && showOptions && (
        <div id={`${instruction.channelCode}-whatsapp`} hidden={extra !== "whatsapp"} className="space-y-3 rounded-xl border border-[#0E6F3A]/30 bg-[#0E6F3A]/5 p-3" data-whatsapp-pay data-extra-panel="whatsapp">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">{t("whatsappPayHint", { workshop: instruction.workshop })}</p>
            <WhatsappPayLink href={whatsapp} label={t("whatsappPayButton")} className="shrink-0" />
          </div>
          {quickLinks.length > 0 && (
            <div className="space-y-2 border-t border-[#0E6F3A]/20 pt-3" data-whatsapp-quick>
              <p className="text-xs font-medium text-muted-foreground">{t("whatsappQuickTitle")}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {quickLinks.map((item) => <WhatsappQuickLink key={item.key} href={item.href} icon={item.icon} label={t(`whatsappQuick.${item.key}`)} />)}
              </div>
            </div>
          )}
        </div>
      )}

      {paid && (
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {t("workshopPaid")}</p>
      )}

      {/* ECOMM-116: un bloque numerado por cada medio que ofrece el taller, separados por «o». */}
      {showOptions && options.length > 0 && (
        <ol className="space-y-0" aria-label={t("paymentOptionsFor", { workshop: instruction.workshop })}>
          {options.map((option, index) => (
            <li key={option}>
              {index > 0 && (
                <div className="flex items-center gap-3 py-2 text-xs font-semibold uppercase text-muted-foreground" aria-hidden="true">
                  <span className="h-px flex-1 bg-border" />{t("paymentOr")}<span className="h-px flex-1 bg-border" />
                </div>
              )}
              <section className="rounded-xl border-2 bg-background p-4" aria-labelledby={`${instruction.channelCode}-${option}`} data-payment-option={option}>
                <h4 id={`${instruction.channelCode}-${option}`} className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground" aria-hidden="true">{index + 1}</span>
                  {option === "paypal" ? <Globe className="h-4 w-4" aria-hidden="true" /> : option === "wallet" ? <QrCode className="h-4 w-4" aria-hidden="true" /> : <Landmark className="h-4 w-4" aria-hidden="true" />}
                  {t(option === "paypal" ? "payWithPayPal" : option === "wallet" ? "scanQrTitle" : "bankTransferTitle")}
                </h4>
                {option === "paypal" && instruction.paypal && (
                  <div className="space-y-2">
                    {instruction.paypal.environment === "sandbox" && <p className="text-xs text-muted-foreground">{t("paypalSandboxNotice")}</p>}
                    {/* El iframe de PayPal trae su propio z-index: `isolate` lo mantiene bajo el encabezado fijo. */}
                    <div className="relative isolate z-0">
                      <PayPalButton
                        config={{ clientId: instruction.paypal.clientId, currencyCode: instruction.currencyCode }}
                        disabled={busy}
                        createOrder={() => createSellerPayPalOrder(jobId, instruction.channelCode, orderCode)}
                        onApprove={async (paypalOrderId) => {
                          setBusy(true);
                          setError("");
                          try {
                            await captureSellerPayPalOrder(instruction.channelCode, paypalOrderId, orderCode);
                            // ECOMM-177: el pago de PayPal se cobra al instante: suena la caja registradora.
                            playFeedback("cash");
                            onSent();
                          } catch (cause) {
                            // El cobro se registró y el servidor lleva al pedido (ya no queda nada por pagar): Next.js navega.
                            if (isNavigationSignal(cause)) {
                              playFeedback("cash");
                              return;
                            }
                            if (handleStale(cause)) return;
                            playFeedback("error");
                            setError(cause instanceof Error ? cause.message : t("paypalError"));
                          } finally {
                            setBusy(false);
                          }
                        }}
                        onError={setError}
                      />
                    </div>
                  </div>
                )}
                {option === "wallet" && (
                  <div className="flex flex-wrap gap-4">
                    {instruction.wallets.map((wallet) => {
                      // ECOMM-84: QR, enlace de pago que abre la app de la billetera, o ambos. El enlace se vuelve a validar aquí.
                      const link = safeHttpsUrl(wallet.paymentUrl);
                      return (
                        <div key={wallet.wallet} className="flex w-full max-w-52 flex-col items-center gap-2 text-center sm:w-48">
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
                )}
                {option === "transfer" && instruction.bankAccount && (
                  <div className="space-y-3">
                    <ol className="list-decimal space-y-1 pl-5 text-sm">
                      <li>{t("transferStepAmount", { amount: amountText, workshop: instruction.workshop })}</li>
                      {details.orderCode && <li>{t("transferStepReference", { code: details.orderCode })}</li>}
                      <li>{deadline ? t("transferStepProofBy", { deadline }) : t("transferStepProof")}</li>
                    </ol>
                    {/* ECOMM-133: todos los datos de la cuenta en un solo texto, para pegarlos en la app del banco o en un chat. */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{t("accountDetails")}</p>
                      <CopyButton
                        text={t("copyAll")}
                        label={t("accountDetails")}
                        value={[
                          `${t("bankName")}: ${instruction.bankAccount.bankName}`,
                          `${t("accountType")}: ${t(instruction.bankAccount.accountType === "CORRIENTE" ? "accountChecking" : "accountSavings")}`,
                          `${t("accountNumber")}: ${instruction.bankAccount.accountNumber}`,
                          ...(instruction.bankAccount.accountHolderName ? [`${t("accountHolder")}: ${instruction.bankAccount.accountHolderName}`] : []),
                          ...(instruction.bankAccount.accountHolderId ? [`${t("accountHolderId")}: ${instruction.bankAccount.accountHolderId}`] : []),
                          `${t("transferAmount")}: ${amountText}`,
                          ...(details.orderCode ? [`${t("transferReference")}: ${details.orderCode}`] : []),
                        ].join("\n")}
                      />
                    </div>
                    <dl data-openreplay-obscured="" className="divide-y rounded-md border bg-background text-sm">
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
                  </div>
                )}
              </section>
            </li>
          ))}
        </ol>
      )}

      {!paid && status === "PENDING" && (
        <p role="status" className="flex items-center gap-2 text-sm"><Clock3 className="h-4 w-4" aria-hidden="true" /> {t("proofStatusPending")}</p>
      )}
      {status === "APPROVED" && (
        <p role="status" className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {t("proofStatusApproved")}</p>
      )}
      {!paid && status === "REJECTED" && (
        <div role="alert" className="space-y-1 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" data-proof-retry-reason>
          <p className="flex items-center gap-2 font-medium"><XCircle className="h-4 w-4" aria-hidden="true" /> {t("proofStatusRejected")}</p>
          {instruction.proofReason && <p className="text-foreground">{t("proofRetryReason", { reason: instruction.proofReason })}</p>}
        </div>
      )}

      {/* Errores de PayPal o del comprobante: se muestran siempre, también en talleres que solo cobran con PayPal. */}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {canSend && instruction.acceptsManualPayment && options.some((option) => option !== "paypal") && (
        <div className="space-y-3 rounded-xl border-2 border-dashed p-4" data-payment-proof>
          <p className="text-sm text-muted-foreground">{t("proofAfterManual")}</p>
          <ProofUpload
            proof={proof}
            setProof={(next) => { setProof(next); setFieldErrors({}); }}
            title={t("proofForWorkshop", { workshop: instruction.workshop })}
            institutions={details.institutions}
            errors={fieldErrors}
          />
          <Button type="button" onClick={send} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {t("proofSendWorkshop")}
          </Button>
        </div>
      )}
    </Card>
  );
}

/**
 * ECOMM-140: estado del pago de un pedido en «Mis pedidos» cuando no queda nada por pagar: cada taller con su
 * comprobante en revisión o su pago confirmado, sin los medios de pago.
 */
function OrderPaymentStatus({ items, allPaid, paymentSent }: { items: PaymentInstruction[]; allPaid: boolean; paymentSent: boolean }) {
  const t = useTranslations("Checkout");
  return (
    <section
      role="status"
      data-order-payment-status={allPaid ? "paid" : "review"}
      className={`space-y-3 rounded-xl border p-4 text-sm ${allPaid ? "border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/30" : "border-amber-500/40 bg-amber-50 dark:bg-amber-950/20"}`}
    >
      <div className="flex gap-3">
        {allPaid
          ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          : <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />}
        <div>
          <p className="font-semibold">{t(allPaid ? "orderPaidTitle" : "orderReviewTitle")}</p>
          {/* ECOMM-143: «Cada taller…» solo con varios talleres; con uno, «El taller…». */}
          <p className="text-muted-foreground">{t(allPaid ? (items.length > 1 ? "orderPaidBody" : "orderPaidBodySingle") : (items.length > 1 ? "orderReviewBody" : "orderReviewBodySingle"))}</p>
        </div>
      </div>
      <ul className="divide-y rounded-lg border bg-background">
        {items.map((item) => (
          <li key={item.channelCode} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0 font-medium">{item.workshop}</span>
            <span className="flex items-center gap-3">
              <span className="font-mono"><Price value={item.amount} currencyCode={item.currencyCode} /></span>
              {item.paid || item.proofStatus === "APPROVED"
                ? <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{t("statusPaid")}</span>
                : <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400"><Clock3 className="h-4 w-4" aria-hidden="true" />{t("statusInReview")}</span>}
            </span>
          </li>
        ))}
      </ul>
      {!allPaid && paymentSent && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">{t("keepShoppingWhileReview")}</p>
          <Button render={<Link href="/" />} nativeButton={false} variant="outline" className="shrink-0">{t("keepShopping")}</Button>
        </div>
      )}
    </section>
  );
}

/**
 * ECOMM-164: el taller rechazó el comprobante pero retuvo la reserva. El modal muestra su motivo y lleva al bloque del
 * taller para volver a ingresar los datos de pago. Se muestra una vez por rechazo (se recuerda en este navegador).
 */
function ProofRetryDialog({ items, onClose }: { items: PaymentInstruction[]; onClose: (focus?: string) => void }) {
  const t = useTranslations("Checkout");
  return (
    <Dialog open={items.length > 0} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg" data-proof-retry-dialog>
        <header className="flex shrink-0 items-start gap-3 border-b bg-background px-5 py-4" data-dialog-header>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200"><XCircle className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-lg font-semibold">{t("proofRetryTitle")}</DialogTitle>
            <DialogDescription className="mt-0.5 text-sm text-muted-foreground">{t("proofRetryDescription")}</DialogDescription>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5" data-dialog-body>
          <ul className="space-y-4">
            {items.map((item) => (
              <li key={item.channelCode} className="space-y-3 rounded-lg border p-3 text-sm">
                <p>{t("proofRetryBody", { workshop: item.workshop })}</p>
                <div className="rounded-md bg-amber-50 p-3 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
                  <p className="text-xs font-semibold uppercase tracking-wide">{t("proofRetryReasonLabel")}</p>
                  <p className="mt-1">«{item.proofReason}»</p>
                </div>
                <Button type="button" className="w-full" onClick={() => onClose(item.channelCode)}>{t("proofRetryAction", { workshop: item.workshop })}</Button>
              </li>
            ))}
          </ul>
        </div>
        <footer className="flex shrink-0 flex-col gap-3 border-t bg-muted/40 px-5 py-3 sm:flex-row sm:items-center sm:justify-between" data-dialog-footer>
          <p className="text-xs text-muted-foreground">{t("proofRetryFooter")}</p>
          <DialogClose render={<Button type="button" variant="outline" className="shrink-0" />}>{t("proofRetryLater")}</DialogClose>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
