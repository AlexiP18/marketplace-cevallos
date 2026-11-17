"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playFeedback } from "@/features/shopping/preferences";
import { FootMeasureDialog } from "@/features/products/foot-measure-dialog";
import type { WorkshopSize } from "@/features/products/size-guide";

/**
 * «Medir mi pie» del catálogo (ECOMM-73): el mismo modal de la ficha, con la tabla de referencia del 20 al 45;
 * el número recomendado se aplica como filtro de talla.
 */
export function Measurement({
  apply,
  chart = [],
}: {
  apply: (value: string) => void;
  chart?: WorkshopSize[];
}) {
  const t = useTranslations("Catalog");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full justify-start"
        onClick={() => {
          setOpen(true);
          playFeedback("click");
        }}
      >
        <Ruler className="size-4" />
        {t("measure")}
      </Button>
      <FootMeasureDialog
        open={open}
        onOpenChange={setOpen}
        sizes={chart}
        source={{ kind: "reference" }}
        onPick={apply}
        pickLabel={(size) => t("applySizeNumber", { size })}
      />
    </>
  );
}
