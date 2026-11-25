"use client";

import { useQuery } from "@tanstack/react-query";
import { catalogCart } from "@/features/catalog/actions";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Globe, Landmark, Loader2, QrCode, ShieldCheck, Store } from "lucide-react";
import { useCheckout } from "../checkout-provider";
import { useTranslations } from "next-intl";
import { cartWorkshops, PAYMENT_KINDS, paymentAvailability, paymentCode, type WorkshopPaymentKind } from "../../payment-choice.mjs";

interface PaymentStepProps {
  onComplete: () => void;
}

export const PAYMENT_ICONS: Record<WorkshopPaymentKind, typeof Landmark> = { transfer: Landmark, wallet: QrCode, paypal: Globe };

/** Carrito con los talleres y sus medios de pago, compartido por «Medio de pago», la revisión y el paso «Pago». */
export function useCartWorkshops() {
  const cart = useQuery({ queryKey: ["catalog-cart"], queryFn: catalogCart });
  return { workshops: cartWorkshops(cart.data?.lines ?? []), loading: cart.isLoading };
}

/**
 * ECOMM-123: el comprador elige cómo pagará, entre transferencia bancaria, billetera digital o PayPal del taller. Solo
 * se ofrece lo que aceptan todos los talleres del carrito; los métodos de Vendure (p. ej. «Standard Payment» de
 * desarrollo o el PayPal de la plataforma) no se muestran: el pago va directo a cada taller.
 */
export default function PaymentStep({ onComplete }: PaymentStepProps) {
  const t = useTranslations("Checkout");
  const { workshops, loading } = useCartWorkshops();
  const { selectedPaymentMethodCode, setSelectedPaymentMethodCode } = useCheckout();
  const multiple = workshops.length > 1;
  const options = PAYMENT_KINDS.map((kind) => ({ kind, code: paymentCode(kind), ...paymentAvailability(workshops, kind) }));
  const selectable = options.some((option) => option.available && option.code === selectedPaymentMethodCode);

  const optionClass = (selected: boolean, available: boolean) =>
    `p-4 transition-all duration-200 border-2 ${!available ? "opacity-60" : selected ? "border-primary shadow-sm bg-accent/20" : "border-border hover:border-muted-foreground/30"}`;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-lg">{t("selectPaymentMethod")}</h3>
        <p className="text-sm text-muted-foreground mt-1">{multiple ? t("paymentIntroMultiple", { count: workshops.length }) : t("paymentIntroSingle")}</p>
      </div>

      {/* «Pagar a cada taller» solo tiene sentido con productos de talleres distintos. */}
      {multiple && (
        <p className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-sm" data-multiple-workshops>
          <Store className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{t("payEachWorkshopNote", { workshops: workshops.map((workshop) => workshop.name).join(", ") })}</span>
        </p>
      )}

      {loading ? (
        <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" aria-hidden="true" />{t("loadingPaymentOptions")}</p>
      ) : !options.some((option) => option.available) ? (
        <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{t("noPaymentMethods")}</p>
      ) : (
        <RadioGroup value={selectedPaymentMethodCode || ""} onValueChange={setSelectedPaymentMethodCode} className="space-y-3">
          {options.map(({ kind, code, available, missing }) => {
            const Icon = PAYMENT_ICONS[kind];
            const selected = selectedPaymentMethodCode === code;
            return (
              <Label key={code} htmlFor={code} className={available ? "cursor-pointer block" : "block cursor-not-allowed"}>
                <Card className={optionClass(selected, available)} data-payment-kind={kind}>
                  <div className="flex items-start gap-4">
                    <div className="pt-1">
                      <RadioGroupItem value={code} id={code} disabled={!available} />
                    </div>
                    <div className="p-2 rounded-lg bg-background border flex items-center justify-center shrink-0">
                      <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-foreground">{t(`paymentKind.${kind}`)}</p>
                      <p className="text-sm text-muted-foreground mt-1.5">{t(`paymentKindDescription.${kind}`)}</p>
                      {!available && missing.length > 0 && (
                        <p className="mt-2 text-xs font-medium text-destructive">{t("paymentKindMissing", { workshops: missing.join(", ") })}</p>
                      )}
                    </div>
                  </div>
                </Card>
              </Label>
            );
          })}
        </RadioGroup>
      )}

      <div className="rounded-lg border bg-muted/40 p-3.5 flex items-start gap-3 text-xs text-muted-foreground">
        <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-foreground">{t("paymentAndReceipts")}</p>
          <p className="mt-0.5">{t("receiptPrivacy")}</p>
        </div>
      </div>

      <Button onClick={() => selectable && onComplete()} disabled={!selectable} className="w-full" size="lg">
        <CheckCircle2 className="h-4 w-4 mr-2" />
        {t("continueToReview")}
      </Button>
    </div>
  );
}
