"use client";
import {useSearchParams} from "next/navigation";
import {useRouter, usePathname} from "@/platform/i18n/navigation";
import {useTranslations} from "next-intl";
import {useTransition} from "react";
import {playFeedback} from "@/features/shopping/preferences";
import {readFilters, purchaseModeUrl} from "./model";

export function PurchaseModeSwitch() {
  const t = useTranslations("Catalog");
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const mode = readFilters(new URLSearchParams(params.toString())).modo;
  return <div className="purchase-mode" role="group" aria-label={t("purchaseMode")} aria-busy={pending}>
    {(["b2c", "b2b"] as const).map(value => <button key={value}
      aria-pressed={mode === value} disabled={pending}
      className="min-h-11 min-w-11"
      onClick={() => {
        playFeedback("click");
        startTransition(() => router.push(purchaseModeUrl(pathname, params.toString(), value), {scroll:false}));
      }}>
      {t(value === "b2c" ? "retail" : "wholesale")}
      <span>{t(value === "b2c" ? "perPair" : "curveDozen")}</span>
    </button>)}
  </div>;
}
