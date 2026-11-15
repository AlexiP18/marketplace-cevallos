"use client";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { playFeedback } from "@/features/shopping/preferences";
import { recommendSize } from "../model";
import {
  formatCm,
  recommendSizeFromChart,
  type WorkshopSize,
} from "@/features/products/size-guide";

/**
 * «Medir mi pie» del catálogo. Con la tabla de referencia (20 al 45) recomienda el menor número que alcanza el pie
 * medido, también para niños (ECOMM-73). Sin ella, usa la estimación genérica para adultos (EU 34–44).
 */
export function Measurement({
  apply,
  chart = [],
}: {
  apply: (value: string) => void;
  chart?: WorkshopSize[];
}) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  const [mm, setMm] = useState(245);
  const [unit, setUnit] = useState<"cm" | "mm">("cm");
  const [open, setOpen] = useState(false);
  const fromChart = chart.length
    ? recommendSizeFromChart(
        { workshopName: "", isReference: true, sizes: chart },
        mm,
      )
    : null;
  const recommended = chart.length
    ? (fromChart?.size ?? null)
    : recommendSize(mm)?.toString() ?? null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" className="w-full justify-start" />}
      >
        <Ruler className="size-4" />
        {t("measure")}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("measureTitle")}</DialogTitle>
          <DialogDescription>{t("measureHelp")}</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          {(["cm", "mm"] as const).map((u) => (
            <button
              key={u}
              className="catalog-chip"
              aria-pressed={unit === u}
              onClick={() => setUnit(u)}
            >
              {u}
            </button>
          ))}
        </div>
        <label className="space-y-4">
          {t("footLength")}{" "}
          <strong className="float-right font-mono">
            {unit === "cm" ? formatCm(mm, locale) : `${mm} mm`}
          </strong>
          <input
            type="range"
            min={chart.length ? 100 : 220}
            max={chart.length ? 320 : 295}
            step={1}
            value={mm}
            aria-label={t("footLengthLabel")}
            className="min-h-11 w-full accent-primary"
            onChange={(e) => {
              setMm(Number(e.target.value));
              playFeedback("click");
            }}
          />
        </label>
        <div className="border p-6">
          <p className="text-xs uppercase tracking-widest">
            {t("recommended")}
          </p>
          <p className="mt-2 font-display text-5xl font-bold">
            EU {recommended ?? t("consult")}
          </p>
          {fromChart && (
            <p className="mt-2 text-sm">
              {t("measureReference", {
                length: formatCm(fromChart.lengthMm, locale),
              })}
            </p>
          )}
          <p className="mt-2 text-sm text-muted-foreground">
            {t("measureDisclaimer")}
          </p>
        </div>
        <button
          className="catalog-cta"
          disabled={recommended === null}
          onClick={() => {
            if (recommended !== null) {
              apply(recommended);
              setOpen(false);
            }
          }}
        >
          {t("applySize")}
        </button>
      </DialogContent>
    </Dialog>
  );
}
