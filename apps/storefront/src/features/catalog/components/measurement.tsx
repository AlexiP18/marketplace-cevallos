"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { playFeedback } from "@/features/shopping/preferences";
import { recommendSize } from "../model";

export function Measurement({ apply }: { apply: (value: string) => void }) {
  const t = useTranslations("Catalog");
  const [mm, setMm] = useState(260);
  const [unit, setUnit] = useState<"cm" | "mm">("cm");
  const [open, setOpen] = useState(false);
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
            {unit === "cm" ? (mm / 10).toFixed(1) : mm} {unit}
          </strong>
          <input
            type="range"
            min={220}
            max={295}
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
            EU {recommendSize(mm) ?? t("consult")}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("measureDisclaimer")}
          </p>
        </div>
        <button
          className="catalog-cta"
          disabled={recommendSize(mm) === null}
          onClick={() => {
            const size = recommendSize(mm);
            if (size !== null) {
              apply(String(size));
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
