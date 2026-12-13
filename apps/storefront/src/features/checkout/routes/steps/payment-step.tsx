"use client";

import { useQuery } from "@tanstack/react-query";
import { useHydrated } from '@/lib/use-hydrated';
import { catalogCart } from "@/features/catalog/actions";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Globe, Landmark, Loader2, QrCode, ShieldCheck, Store } from "lucide-react";
import { useCheckout } from "../checkout-provider";
import { useTranslations } from "next-intl";
import { cartWorkshops, paymentCode, resolvedWorkshopKinds, workshopKinds, type WorkshopPaymentKind } from "../../payment-choice.mjs";

interface PaymentStepProps {
  onComplete: () => void;
}

export const PAYMENT_ICONS: Record<WorkshopPaymentKind, typeof Landmark> = { transfer: Landmark, wallet: QrCode, paypal: Globe };

/** Carrito con los talleres y sus medios de pago, compartido por «Medio de pago», la revisión y el paso «Pago». */
export function useCartWorkshops() {
  const cart = useQuery({ queryKey: ["catalog-cart"], queryFn: catalogCart });
  // ECOMM-213: el encabezado puede tenerla en caché antes de hidratar; el primer dibujo repite el del servidor (cargando).
  const hydrated = useHydrated();
  return { workshops: cartWorkshops(hydrated ? cart.data?.lines ?? [] : []), loading: !hydrated || cart.isLoading };
}

/**
 * ECOMM-123: el comprador elige cómo pagará, entre transferencia bancaria, billetera digital o PayPal del taller; el pago
 * va directo a cada taller. ECOMM-156: un bloque por taller con los medios que ofrece ese taller, y se elige uno en cada
 * bloque (antes solo se ofrecía lo que aceptaban todos).
 */
export default function PaymentStep({ onComplete }: PaymentStepProps) {
  const t = useTranslations("Checkout");
  const { workshops, loading } = useCartWorkshops();
  const { setSelectedPaymentMethodCode, workshopPaymentKinds, setWorkshopPaymentKinds } = useCheckout();
  const multiple = workshops.length > 1;
  // ECOMM-156: cada taller con sus propios medios; si ofrece uno solo, queda elegido.
  const resolved = resolvedWorkshopKinds(workshops, workshopPaymentKinds);
  const missing = workshops.filter((workshop) => !resolved[workshop.code]);
  const without = workshops.filter((workshop) => workshopKinds(workshop).length === 0);
  const ready = workshops.length > 0 && missing.length === 0;
  const choose = (code: string, kind: WorkshopPaymentKind) => setWorkshopPaymentKinds({ ...resolved, [code]: kind });
  const optionClass = (selected: boolean) =>
    `p-3 transition-all duration-200 border-2 ${selected ? "border-primary shadow-sm bg-accent/20" : "border-border hover:border-muted-foreground/30"}`;

  const continueToReview = () => {
    if (!ready) return;
    setWorkshopPaymentKinds(resolved);
    // El código general marca el pago directo al taller; el medio de cada uno va en `workshopPaymentKinds`.
    setSelectedPaymentMethodCode(paymentCode(resolved[workshops[0].code]));
    onComplete();
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-lg">{t("selectPaymentMethod")}</h3>
        <p className="text-sm text-muted-foreground mt-1">{multiple ? t("paymentIntroMultiple", { count: workshops.length }) : t("paymentIntroSingle")}</p>
      </div>

      {loading ? (
        <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" aria-hidden="true" />{t("loadingPaymentOptions")}</p>
      ) : without.length > 0 || !workshops.length ? (
        <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{without.length ? t("workshopNoPaymentMethods", { workshops: without.map((workshop) => workshop.name).join(", ") }) : t("noPaymentMethods")}</p>
      ) : (
        <div className="space-y-4">
          {workshops.map((workshop) => {
            const kinds = workshopKinds(workshop);
            return (
              <fieldset key={workshop.code} className="space-y-2 rounded-xl border p-3 sm:p-4" data-payment-workshop={workshop.code}>
                <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
                  <Store className="size-4 text-primary" aria-hidden="true" />{multiple ? t("payBlockTitle", { workshop: workshop.name }) : t("payBlockTitleSingle", { workshop: workshop.name })}
                </legend>
                <RadioGroup value={resolved[workshop.code] ?? ""} onValueChange={(value) => choose(workshop.code, value as WorkshopPaymentKind)} className="grid gap-2 sm:grid-cols-2">
                  {kinds.map((kind) => {
                    const Icon = PAYMENT_ICONS[kind];
                    const id = `${workshop.code}-${kind}`;
                    const selected = resolved[workshop.code] === kind;
                    return (
                      <Label key={kind} htmlFor={id} className="block cursor-pointer">
                        <Card className={optionClass(selected)} data-payment-kind={kind}>
                          <div className="flex items-start gap-3">
                            <div className="pt-1"><RadioGroupItem value={kind} id={id} /></div>
                            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground">{t(`paymentKind.${kind}`)}</p>
                              <p className="text-xs text-muted-foreground mt-1">{t(`paymentKindDescription.${kind}`)}</p>
                            </div>
                          </div>
                        </Card>
                      </Label>
                    );
                  })}
                </RadioGroup>
              </fieldset>
            );
          })}
        </div>
      )}

      <div className="rounded-lg border bg-muted/40 p-3.5 flex items-start gap-3 text-xs text-muted-foreground">
        <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-foreground">{t("paymentAndReceipts")}</p>
          <p className="mt-0.5">{t("receiptPrivacy")}</p>
        </div>
      </div>

      {!loading && !ready && workshops.length > 0 && without.length === 0 && <p className="text-xs text-muted-foreground">{t("payChooseEach", { workshops: missing.map((workshop) => workshop.name).join(", ") })}</p>}
      <Button onClick={continueToReview} disabled={!ready} className="w-full" size="lg">
        <CheckCircle2 className="h-4 w-4 mr-2" />
        {t("continueToReview")}
      </Button>
    </div>
  );
}
