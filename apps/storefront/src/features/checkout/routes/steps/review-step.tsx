"use client";

import { useProofDraft } from "@/features/catalog/purchase";
import { useQueryClient } from "@tanstack/react-query";
import { ProofUpload } from "@/features/catalog/proof-upload";
import { safeHtml } from "@/lib/safe-html";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  MapPin,
  Truck,
  CreditCard,
  Edit,
  Mail,
  Smartphone,
  Globe,
} from "lucide-react";
import { useCheckout } from "../checkout-provider";
import {
  placeOrder as placeOrderAction,
  reserveCheckoutStock,
  submitBankProof,
} from "../actions";
import { Price } from "@/features/pricing/price";
import { useTranslations } from "next-intl";

interface ReviewStepProps {
  onEditStep: (step: "contact" | "shipping" | "delivery" | "payment") => void;
}

export default function ReviewStep({ onEditStep }: ReviewStepProps) {
  const t = useTranslations("Checkout");
  const { order, paymentMethods, selectedPaymentMethodCode, isGuest } =
    useCheckout();
  const { proof } = useProofDraft();
  const client = useQueryClient();
  const [proofSent, setProofSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [stockConfirmed, setStockConfirmed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  const selectedPaymentMethod =
    selectedPaymentMethodCode === "bank-proof"
      ? { name: t("proofTitle"), description: "" }
      : paymentMethods.find(
          (method) => method.code === selectedPaymentMethodCode,
        );

  const handlePlaceOrder = async () => {
    if (!selectedPaymentMethodCode) return;

    if (proofSent) return;
    if (
      selectedPaymentMethodCode === "bank-proof" &&
      (!proof || proof.reference.trim().length < 3 || proof.institution.trim().length < 3)
    ) {
      setErrorMessage(t("proofComplete"));
      return;
    }
    setLoading(true);
    setErrorMessage(undefined);
    setStockConfirmed(false);
    try {
      const stock = await reserveCheckoutStock();
      if (stock.error) throw new Error(stock.error);
      setStockConfirmed(stock.stockConfirmed);
      if (selectedPaymentMethodCode === "bank-proof") {
        if (
          !proof ||
          proof.reference.trim().length < 3 ||
          proof.institution.trim().length < 3
        )
          throw new Error(t("proofRequired"));
        await submitBankProof(stock.id, {
          file: proof.file,
          reference: proof.reference,
          institution: proof.institution,
          amount: order.totalWithTax,
        });
        setProofSent(true);
        setLoading(false);
        await client.invalidateQueries({ queryKey: ["catalog-cart"] });
        return;
      }
      const result = await placeOrderAction(
        selectedPaymentMethodCode,
        {},
        stock.id,
      );
      if (result?.error) throw new Error(result.error);
    } catch (error) {
      if (error instanceof Error && error.message.includes("NEXT_REDIRECT")) {
        throw error;
      }
      setErrorMessage(
        error instanceof Error ? error.message : t("unexpectedError"),
      );
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {proofSent && (
        <p role="status" className="border border-primary p-4">
          {t("proofPending")}
        </p>
      )}
      {selectedPaymentMethodCode === "bank-proof" && !proofSent && (
        <ProofUpload />
      )}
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
                disabled={loading || proofSent}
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
                disabled={loading || proofSent}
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
                disabled={loading || proofSent}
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
            {selectedPaymentMethodCode === "payphone" ? (
              <Smartphone className="h-5 w-5 text-emerald-600" />
            ) : selectedPaymentMethodCode === "paypal" ? (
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
                  {selectedPaymentMethodCode === "payphone" && (
                    <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                      Ecuador
                    </span>
                  )}
                  {selectedPaymentMethodCode === "paypal" && (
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
                disabled={loading || proofSent}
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

      <Button
        onClick={handlePlaceOrder}
        disabled={
          loading ||
          proofSent ||
          !order.shippingAddress ||
          !order.shippingLines?.length ||
          !selectedPaymentMethodCode
        }
        size="lg"
        className="w-full"
      >
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {proofSent
          ? t("proofSent")
          : selectedPaymentMethodCode === "bank-proof"
            ? t("proofSubmit")
            : t("placeOrder")}
      </Button>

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
