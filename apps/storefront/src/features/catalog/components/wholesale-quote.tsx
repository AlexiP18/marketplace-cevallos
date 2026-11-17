"use client";
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ProductWhatsappButton, type WholesaleWhatsappCurve } from "@/features/seller/workshops/product-whatsapp";
import type { ProductWhatsappContact } from "@/features/seller/workshops/contact";
import { wholesaleQuoteEligibility } from "../actions";
import { IdentificationPrompt } from "./identification-prompt";

const ELIGIBILITY = ["wholesale-quote-eligibility"];

/**
 * «Cotizar por WhatsApp» en Mayorista B2B (ECOMM-93). Solo con sesión y cédula o RUC válida se muestra el enlace al
 * WhatsApp del taller. Sin sesión pide ingresar; sin identificación la pide en la tarjeta y, al guardarla, aparece el
 * enlace (abrir WhatsApp tras esperar al servidor lo bloquearía el navegador como ventana emergente).
 */
export function WholesaleQuote({ contact, productName, productSlug, curve, requireLogin }: {
  contact?: ProductWhatsappContact | null;
  productName: string;
  productSlug: string;
  curve: WholesaleWhatsappCurve | null;
  requireLogin: () => void;
}) {
  const t = useTranslations("Catalog");
  const client = useQueryClient();
  const [askIdentification, setAskIdentification] = useState(false);
  const eligibility = useQuery({ queryKey: ELIGIBILITY, queryFn: () => wholesaleQuoteEligibility(), staleTime: 0 });
  if (!contact) return null;
  if (eligibility.data?.loggedIn && eligibility.data.hasIdentification) {
    return <ProductWhatsappButton contact={contact} productName={productName} productSlug={productSlug} wholesale={curve} />;
  }
  const quoting = Boolean(curve?.lines.some((line) => line.quantity > 0));
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={eligibility.isLoading}
        onClick={() => (eligibility.data?.loggedIn ? setAskIdentification(true) : requireLogin())}
        className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#128C4A] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0E6F3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C4A] disabled:opacity-60"
      >
        <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
        <span>{t(quoting ? "quoteCurveWhatsapp" : "quoteAskWhatsapp")}</span>
      </button>
      <p className="text-xs text-muted-foreground">
        {t(eligibility.data?.loggedIn ? "quoteNeedsIdentification" : "quoteNeedsLogin")}
      </p>
      {askIdentification && (
        <IdentificationPrompt
          onSaved={() => {
            setAskIdentification(false);
            void client.invalidateQueries({ queryKey: ELIGIBILITY });
          }}
        />
      )}
    </div>
  );
}
