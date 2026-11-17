"use client";

import { useQuery } from "@tanstack/react-query";
import { catalogCart } from "@/features/catalog/actions";
import { safeHtml } from "@/lib/safe-html";

import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { CreditCard, Globe, Landmark, QrCode, ShieldCheck, CheckCircle2 } from "lucide-react";
import { useCheckout } from "../checkout-provider";
import { useTranslations } from "next-intl";

/**
 * Código de la opción «pagar a cada taller»: tras reservar, cada taller ofrece su PayPal, sus QR de
 * billeteras digitales y su cuenta de transferencia (con comprobante).
 */
export const MANUAL_PAYMENT_CODE = "bank-proof";

interface PaymentStepProps {
  onComplete: () => void;
}

export default function PaymentStep({ onComplete }: PaymentStepProps) {
  const t = useTranslations("Checkout");
  const cart = useQuery({ queryKey: ["catalog-cart"], queryFn: catalogCart });
  const manualEligible = Boolean(
    cart.data?.lines.length &&
      cart.data.lines.every((l) => l.marketplaceWorkshop?.acceptsManualPayment || l.marketplaceWorkshop?.acceptsPayPal),
  );
  const checkout = useCheckout();
  const { selectedPaymentMethodCode, setSelectedPaymentMethodCode } = checkout;
  // El PayPal de la plataforma se reemplazó por el PayPal propio de cada taller (dentro de «pagar a cada taller»).
  const paymentMethods = checkout.paymentMethods.filter((method) => method.code !== "paypal");

  const handleContinue = () => {
    if (!selectedPaymentMethodCode) return;
    onComplete();
  };

  const optionClass = (selected: boolean) =>
    `p-4 transition-all duration-200 border-2 ${selected ? "border-primary shadow-sm bg-accent/20" : "border-border hover:border-muted-foreground/30"}`;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-lg">{t("selectPaymentMethod")}</h3>
        <p className="text-sm text-muted-foreground mt-1">{t("paymentIntro")}</p>
      </div>

      <RadioGroup value={selectedPaymentMethodCode || ""} onValueChange={setSelectedPaymentMethodCode} className="space-y-3">
        {manualEligible && (
          <Label htmlFor={MANUAL_PAYMENT_CODE} className="cursor-pointer block">
            <Card className={optionClass(selectedPaymentMethodCode === MANUAL_PAYMENT_CODE)}>
              <div className="flex items-start gap-4">
                <div className="pt-1">
                  <RadioGroupItem value={MANUAL_PAYMENT_CODE} id={MANUAL_PAYMENT_CODE} />
                </div>
                <div className="p-2 rounded-lg bg-background border flex items-center justify-center shrink-0">
                  <Landmark className="h-6 w-6 text-emerald-600" aria-hidden="true" />
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">{t("manualMethod")}</p>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      🇪🇨 {t("paymentBadgeLocal")}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1.5">{t("manualMethodDescription")}</p>
                  {/* Los tres medios de cada taller, con la transferencia bancaria primero (ECOMM-92). */}
                  <ul className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {[{ icon: Landmark, key: "methodTransfer" }, { icon: QrCode, key: "methodWallet" }, { icon: Globe, key: "methodPayPal" }].map(({ icon: Icon, key }) => (
                      <li key={key} className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />{t(key as "methodTransfer" | "methodWallet" | "methodPayPal")}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
          </Label>
        )}
        {paymentMethods.map((method) => {
          const isSelected = selectedPaymentMethodCode === method.code;
          const paypal = method.code === "paypal";
          return (
            <Label key={method.code} htmlFor={method.code} className="cursor-pointer block">
              <Card className={optionClass(isSelected)}>
                <div className="flex items-start gap-4">
                  <div className="pt-1">
                    <RadioGroupItem value={method.code} id={method.code} />
                  </div>
                  <div className="p-2 rounded-lg bg-background border flex items-center justify-center shrink-0">
                    {paypal ? <Globe className="h-6 w-6 text-blue-600" /> : <CreditCard className="h-6 w-6 text-muted-foreground" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-foreground">{method.name}</p>
                      {paypal && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                          🌐 {t("paymentBadgeInternational")}
                        </span>
                      )}
                    </div>
                    {method.description && (
                      <p className="text-sm text-muted-foreground mt-1.5" dangerouslySetInnerHTML={{ __html: safeHtml(method.description) }} />
                    )}
                    {paypal && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{t("paymentOptions")}</span>
                        <span className="bg-muted px-2 py-0.5 rounded">{t("paymentPaypalAccount")}</span>
                        <span className="bg-muted px-2 py-0.5 rounded">{t("paymentInternationalCards")}</span>
                        <span className="bg-muted px-2 py-0.5 rounded">{t("paymentBuyerProtection")}</span>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </Label>
          );
        })}
      </RadioGroup>

      <div className="rounded-lg border bg-muted/40 p-3.5 flex items-start gap-3 text-xs text-muted-foreground">
        <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-foreground">{t("paymentAndReceipts")}</p>
          <p className="mt-0.5">{t("receiptPrivacy")}</p>
        </div>
      </div>

      <Button onClick={handleContinue} disabled={!selectedPaymentMethodCode} className="w-full" size="lg">
        <CheckCircle2 className="h-4 w-4 mr-2" />
        {t("continueToReview")}
      </Button>
    </div>
  );
}
