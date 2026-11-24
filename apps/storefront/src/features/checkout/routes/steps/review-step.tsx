"use client";

import { useStaleDeploymentHandler } from '@/platform/stale-deployment';
import { useQueryClient } from "@tanstack/react-query";
import { safeHtml } from "@/lib/safe-html";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  MapPin,
  Truck,
  CreditCard,
  Edit,
  Mail,
  QrCode,
  Globe,
} from "lucide-react";
import { useCheckout } from "../checkout-provider";
import {
  placeOrder as placeOrderAction,
  reserveCheckoutStock,
} from "../actions";
import { MANUAL_PAYMENT_CODE } from "./payment-step";
import { ManualPaymentPanel } from "./manual-payment-panel";
import { Price } from "@/features/pricing/price";
import { useTranslations } from "next-intl";
import { AlarmClock } from "lucide-react";
import { announceReservationChange } from "@/features/orders/reservation-countdown";

interface ReviewStepProps {
  onEditStep: (step: "contact" | "shipping" | "delivery" | "payment") => void;
}

export default function ReviewStep({ onEditStep }: ReviewStepProps) {
  const t = useTranslations("Checkout");
  const handleStale = useStaleDeploymentHandler();
  const { order, paymentMethods, selectedPaymentMethodCode, isGuest } =
    useCheckout();
  const client = useQueryClient();
  const [jobId, setJobId] = useState<string>();
  const jobRef = useRef<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [stockConfirmed, setStockConfirmed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const isManual = selectedPaymentMethodCode === MANUAL_PAYMENT_CODE;
  const isPayPal = selectedPaymentMethodCode === "paypal";

  const selectedPaymentMethod = isManual
    ? { name: t("manualMethod"), description: "" }
    : paymentMethods.find((method) => method.code === selectedPaymentMethodCode);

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
    setJobId(stock.id);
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
      {isManual && jobId && <ManualPaymentPanel jobId={jobId} onReservationLost={() => {
        // La reserva venció o falló: se libera el estado para editar el pedido o reservar de nuevo.
        jobRef.current = undefined;
        setJobId(undefined);
        setStockConfirmed(false);
        announceReservationChange();
      }} />}
      {/* ECOMM-116: el plazo de 45 minutos se anuncia antes de confirmar; el contador flotante lo sigue después. */}
      <section aria-labelledby="payment-window-title" className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/70 dark:bg-amber-950/40 dark:text-amber-100">
        <h3 id="payment-window-title" className="flex items-center gap-2 font-semibold">
          <AlarmClock className="size-5 shrink-0" aria-hidden="true" />
          {t("paymentWindowTitle")}
        </h3>
        <p className="mt-1 text-sm">{t(reserved ? "paymentWindowRunning" : "paymentWindowBody")}</p>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">
          <li>{t("paymentWindowPay")}</li>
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
          {order.shippingLines && order.shippingLines.length > 0 ? (
            <div className="text-sm space-y-3">
              <div>
                <p className="font-medium">
                  {order.shippingLines[0].shippingMethod.name}
                </p>
                <p className="text-muted-foreground">
                  {order.shippingLines[0].priceWithTax === 0 ? (
                    t("free")
                  ) : (
                    <Price
                      value={order.shippingLines[0].priceWithTax}
                      currencyCode={order.currencyCode}
                    />
                  )}
                </p>
              </div>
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
            {isManual ? (
              <QrCode className="h-5 w-5 text-emerald-600" />
            ) : isPayPal ? (
              <Globe className="h-5 w-5 text-blue-600" />
            ) : (
              <CreditCard className="h-5 w-5 text-muted-foreground" />
            )}
            <h4 className="font-medium">{t("paymentMethod")}</h4>
          </div>
          {selectedPaymentMethod ? (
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

      {!(isManual && reserved) && (
        <Button onClick={() => handlePlaceOrder()} disabled={loading || !ready} size="lg" className="w-full">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isManual ? t("manualReserve") : t("placeOrder")}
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
