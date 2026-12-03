"use client";

import { useStaleDeploymentHandler } from '@/platform/stale-deployment';
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { safeHtml } from "@/lib/safe-html";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  MapPin,
  Truck,
  CreditCard,
  Edit,
  Mail,
} from "lucide-react";
import { useCheckout } from "../checkout-provider";
import {
  placeOrder as placeOrderAction,
  reserveCheckoutStock,
} from "../actions";
import { PAYMENT_ICONS, useCartWorkshops } from "./payment-step";
import { paymentKindOf } from "../../payment-choice.mjs";
import { getShippingQuote, type ShippingOption } from "../shipping-actions";
import { Price } from "@/features/pricing/price";
import { useTranslations } from "next-intl";
import { AlarmClock } from "lucide-react";
import { announceReservationChange } from "@/features/orders/reservation-countdown";

interface ReviewStepProps {
  onEditStep: (step: "contact" | "shipping" | "delivery" | "payment") => void;
  /** ECOMM-123: tras reservar, el pago sigue en el paso 5, «Pago». */
  onReserved: (jobId: string) => void;
  /** Reserva vigente (la guarda el flujo del checkout); sin ella se puede volver a reservar. */
  jobId?: string;
}

export default function ReviewStep({ onEditStep, onReserved, jobId }: ReviewStepProps) {
  const t = useTranslations("Checkout");
  const handleStale = useStaleDeploymentHandler();
  const { order, paymentMethods, selectedPaymentMethodCode, workshopPaymentKinds, isGuest } =
    useCheckout();
  const client = useQueryClient();
  const jobRef = useRef<string | undefined>(jobId);
  useEffect(() => { jobRef.current = jobId; }, [jobId]);
  const [loading, setLoading] = useState(false);
  const [stockConfirmed, setStockConfirmed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const paymentKind = paymentKindOf(selectedPaymentMethodCode);
  const isManual = paymentKind !== null;
  const isPayPal = selectedPaymentMethodCode === "paypal";
  const { workshops } = useCartWorkshops();
  const multiple = workshops.length > 1;
  const PaymentIcon = paymentKind ? PAYMENT_ICONS[paymentKind] : CreditCard;

  // ECOMM-123: el medio elegido; «Pagar a cada taller» solo si el carrito tiene talleres distintos.
  // ECOMM-156: con varios talleres, el medio de cada uno.
  const byWorkshop = workshops.filter((workshop) => workshopPaymentKinds[workshop.code]).map((workshop) => t("payKindsByWorkshop", { kind: t(`paymentKind.${workshopPaymentKinds[workshop.code]}`), workshop: workshop.name }));
  const selectedPaymentMethod = paymentKind
    ? multiple && byWorkshop.length
      ? { name: byWorkshop.join(" · "), description: t("payEachWorkshopShort", { count: workshops.length }) }
      : { name: t(`paymentKind.${paymentKind}`), description: multiple ? t("payEachWorkshopShort", { count: workshops.length }) : t("payWorkshopShort", { workshop: workshops[0]?.name ?? "" }) }
    : paymentMethods.find((method) => method.code === selectedPaymentMethodCode);
  const shippingLine = order.shippingLines?.[0];
  // ECOMM-123: lo elegido en el paso 2 con transportista, servicio y plazo de cada taller (ECOMM-118), o el envío comunitario.
  const quote = useQuery({ queryKey: ["marketplace-shipping"], queryFn: getShippingQuote });
  const chosen = (() => {
    const data = quote.data;
    if (!data?.selected) return [];
    const find = (options: ShippingOption[], carrierId: string) => options.find((option) => option.carrierId === carrierId);
    // ECOMM-156: el envío comunitario del grupo y, aparte, el de cada taller que va por separado.
    const communityIds = data.community?.channelIds ?? [];
    const communityPick = data.selected.community ? data.selected.choices.find((choice) => communityIds.includes(choice.channelId)) : undefined;
    const communityOption = communityPick && data.community?.options.find((item) => item.carrierId === communityPick.carrierId);
    const community = communityOption ? [{ key: "community", label: t("communityChosenTurn"), option: communityOption }] : [];
    return [...community, ...data.groups.filter((group) => !communityIds.includes(group.channelId) || !data.selected?.community).flatMap((group) => {
      const pick = data.selected?.choices.find((choice) => choice.channelId === group.channelId);
      const option = pick && find(group.options, pick.carrierId);
      return option ? [{ key: group.channelId, label: group.workshop, option }] : [];
    })];
  })();

  const ready = Boolean(order.shippingAddress && order.shippingLines?.length && selectedPaymentMethodCode);
  const reserved = Boolean(jobId);

  /** Reserva el stock una sola vez; el pedido queda listo para pagar hasta que venza la reserva. */
  const reserve = async () => {
    if (jobRef.current) return jobRef.current;
    setStockConfirmed(false);
    const stock = await reserveCheckoutStock();
    if (stock.error) throw new Error(stock.error);
    setStockConfirmed(stock.stockConfirmed);
    jobRef.current = stock.id;
    // El contador flotante empieza al instante, sin esperar su consulta periódica (ECOMM-116).
    announceReservationChange();
    return stock.id;
  };

  const fail = (error: unknown) => {
    if (error instanceof Error && error.message.includes("NEXT_REDIRECT")) throw error;
    if (handleStale(error)) return;
    setErrorMessage(error instanceof Error ? error.message : t("unexpectedError"));
    setLoading(false);
  };

  const handlePlaceOrder = async (metadata: Record<string, unknown> = {}) => {
    if (!selectedPaymentMethodCode) return;
    setLoading(true);
    setErrorMessage(undefined);
    try {
      const id = await reserve();
      if (isManual) {
        setLoading(false);
        await client.invalidateQueries({ queryKey: ["catalog-cart"] });
        onReserved(id);
        return;
      }
      const result = await placeOrderAction(selectedPaymentMethodCode, metadata, id);
      if (result?.error) throw new Error(result.error);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <div className="space-y-6">
      {/* ECOMM-116: el plazo de 45 minutos se anuncia antes de confirmar; el contador flotante lo sigue después. */}
      <section aria-labelledby="payment-window-title" className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/70 dark:bg-amber-950/40 dark:text-amber-100">
        <h3 id="payment-window-title" className="flex items-center gap-2 font-semibold">
          <AlarmClock className="size-5 shrink-0" aria-hidden="true" />
          {t("paymentWindowTitle")}
        </h3>
        <p className="mt-1 text-sm">{t(reserved ? "paymentWindowRunning" : "paymentWindowBody")}</p>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">
          <li>{multiple ? t("paymentWindowPay") : t("paymentWindowPaySingle")}</li>
          <li>{t("paymentWindowProof")}</li>
          <li>{t("paymentWindowAgree")}</li>
        </ul>
      </section>
      {loading && (
        <p role="status" className="rounded-md border p-3 text-sm">
          {stockConfirmed ? t("stockReservedPreparing") : t("reservingStock")}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      )}
      <h3 className="font-semibold text-lg">{t("reviewYourOrder")}</h3>

      <div
        className={`grid grid-cols-1 gap-6 ${isGuest ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"}`}
      >
        {isGuest && order.customer && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-muted-foreground" />
              <h4 className="font-medium">{t("contact")}</h4>
            </div>
            <div className="text-sm space-y-3">
              <div>
                <p className="font-medium">
                  {order.customer.firstName} {order.customer.lastName}
                </p>
                <p className="text-muted-foreground">
                  {order.customer.emailAddress}
                </p>
              </div>
              <Button
                disabled={loading || reserved}
                variant="outline"
                size="sm"
                onClick={() => onEditStep("contact")}
              >
                <Edit className="h-4 w-4 mr-1" />
                {t("edit")}
              </Button>
            </div>
          </div>
        )}

        {/* Shipping Address */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-muted-foreground" />
            <h4 className="font-medium">{t("shippingAddress")}</h4>
          </div>
          {order.shippingAddress ? (
            <div className="text-sm space-y-3">
              <div>
                <p className="font-medium">{order.shippingAddress.fullName}</p>
                <p className="text-muted-foreground">
                  {order.shippingAddress.streetLine1}
                  {order.shippingAddress.streetLine2 &&
                    `, ${order.shippingAddress.streetLine2}`}
                </p>
                <p className="text-muted-foreground">
                  {order.shippingAddress.city}, {order.shippingAddress.province}{" "}
                  {order.shippingAddress.postalCode}
                </p>
                <p className="text-muted-foreground">
                  {order.shippingAddress.country}
                </p>
                <p className="text-muted-foreground">
                  {order.shippingAddress.phoneNumber}
                </p>
              </div>
              <Button
                disabled={loading || reserved}
                variant="outline"
                size="sm"
                onClick={() => onEditStep("shipping")}
              >
                <Edit className="h-4 w-4 mr-1" />
                {t("edit")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("noShippingAddress")}
            </p>
          )}
        </div>

        {/* Delivery Method */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-muted-foreground" />
            <h4 className="font-medium">{t("deliveryMethod")}</h4>
          </div>
          {shippingLine ? (
            <div className="text-sm space-y-3">
              {/* ECOMM-123: el detalle de lo elegido en el paso 2: método, costo, destino y quién envía. */}
              <dl className="space-y-1.5" data-shipping-detail>
                {chosen.length ? chosen.map(({ key, label, option }) => (
                  <div key={key} className="rounded-md border bg-muted/30 p-2" data-shipping-choice>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{option.name}</dd>
                    <dd className="text-xs text-muted-foreground">{[option.service, option.days].filter(Boolean).join(" · ")}</dd>
                    <dd className="text-xs font-medium">{option.price === 0 ? t("free") : <Price value={option.price} currencyCode={order.currencyCode} />}</dd>
                  </div>
                )) : <>
                  <div>
                    <dt className="sr-only">{t("shippingMethodLabel")}</dt>
                    <dd className="font-medium">{shippingLine.shippingMethod.name}</dd>
                  </div>
                  {shippingLine.shippingMethod.description && (
                    <dd className="text-muted-foreground" dangerouslySetInnerHTML={{ __html: safeHtml(shippingLine.shippingMethod.description) }} />
                  )}
                </>}
                <div className="flex flex-wrap gap-x-1">
                  <dt className="text-muted-foreground">{t(chosen.length > 1 ? "shippingCostTotalLabel" : "shippingCostLabel")}:</dt>
                  <dd className="font-medium">{shippingLine.priceWithTax === 0 ? t("free") : <Price value={shippingLine.priceWithTax} currencyCode={order.currencyCode} />}</dd>
                </div>
                {order.shippingAddress?.city && (
                  <div className="flex flex-wrap gap-x-1">
                    <dt className="text-muted-foreground">{t("shippingDestinationLabel")}:</dt>
                    <dd>{[order.shippingAddress.city, order.shippingAddress.province].filter(Boolean).join(", ")}</dd>
                  </div>
                )}
                {workshops.length > 0 && !chosen.length && (
                  <div className="flex flex-wrap gap-x-1">
                    <dt className="text-muted-foreground">{t(multiple ? "shippingFromMany" : "shippingFromOne")}:</dt>
                    <dd>{workshops.map((workshop) => workshop.name).join(", ")}</dd>
                  </div>
                )}
              </dl>
              <Button
                disabled={loading || reserved}
                variant="outline"
                size="sm"
                onClick={() => onEditStep("delivery")}
              >
                <Edit className="h-4 w-4 mr-1" />
                {t("edit")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("noDeliveryMethod")}
            </p>
          )}
        </div>

        {/* Payment Method */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <PaymentIcon className={`h-5 w-5 ${isManual ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
            <h4 className="font-medium">{t("paymentMethod")}</h4>
          </div>
          {paymentKind && multiple && byWorkshop.length ? (
            // ECOMM-167: con varios talleres, una fila por taller con su medio de pago (antes, todo en una sola línea).
            <div className="text-sm space-y-3">
              <ul className="divide-y rounded-md border bg-muted/30" aria-label={t("paymentMethod")} data-review-payments>
                {workshops.map((workshop) => {
                  const kind = workshopPaymentKinds[workshop.code];
                  const KindIcon = kind ? PAYMENT_ICONS[kind] : CreditCard;
                  return (
                    <li key={workshop.code} className="flex items-center gap-2.5 p-2" data-review-payment={workshop.code}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true"><KindIcon className="size-4" /></span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{workshop.name}</span>
                        <span className="block text-xs text-muted-foreground">{kind ? t(`paymentKind.${kind}`) : t("noPaymentMethod")}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="text-muted-foreground">{t("payEachWorkshopShort", { count: workshops.length })}</p>
              <Button
                disabled={loading || reserved}
                variant="outline"
                size="sm"
                onClick={() => onEditStep("payment")}
              >
                <Edit className="h-4 w-4 mr-1" />
                {t("edit")}
              </Button>
            </div>
          ) : selectedPaymentMethod ? (
            <div className="text-sm space-y-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{selectedPaymentMethod.name}</p>
                  {isPayPal && (
                    <span className="text-[10px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 px-2 py-0.5 rounded-full">
                      {t("paymentBadgeInternationalShort")}
                    </span>
                  )}
                </div>
                {selectedPaymentMethod.description && (
                  <p
                    className="text-muted-foreground mt-1"
                    dangerouslySetInnerHTML={{
                      __html: safeHtml(selectedPaymentMethod.description),
                    }}
                  />
                )}
              </div>
              <Button
                disabled={loading || reserved}
                variant="outline"
                size="sm"
                onClick={() => onEditStep("payment")}
              >
                <Edit className="h-4 w-4 mr-1" />
                {t("edit")}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("noPaymentMethod")}
            </p>
          )}
        </div>
      </div>

      {!reserved && (
        <Button onClick={() => handlePlaceOrder()} disabled={loading || !ready} size="lg" className="w-full">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isManual ? (multiple ? t("manualReserve") : t("manualReserveSingle", { workshop: workshops[0]?.name ?? "" })) : t("placeOrder")}
        </Button>
      )}

      {(!order.shippingAddress ||
        !order.shippingLines?.length ||
        !selectedPaymentMethodCode) && (
        <p className="text-sm text-destructive text-center">
          {t("completeAllSteps")}
        </p>
      )}
    </div>
  );
}
