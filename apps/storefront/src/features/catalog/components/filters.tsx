"use client";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Share2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type CatalogData, type CatalogFilters } from "../model";
import { Measurement } from "./measurement";
import { sizes, materialLabels, soleLabels } from "./footwear-options";
import { swatchBackground, swatchColors } from "@/features/products/option-visuals";

const ALL_WORKSHOPS = "__all__";

/** Tallas sin repetir y de menor a mayor («38,5» como 38.5); las que no son números, al final en orden alfabético. */
export function sortSizes(values: string[]) {
  const number = (size: string) => Number.parseFloat(size.replace(",", "."));
  return [...new Set(values.filter(Boolean))].sort((a, b) => {
    const [x, y] = [number(a), number(b)];
    if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) === Number.isNaN(y) ? a.localeCompare(b, "es") : Number.isNaN(x) ? 1 : -1;
    return x - y;
  });
}

const swatch = (color: { name: string; hex: string | null }) =>
  swatchBackground(swatchColors(color.name, color.hex ? [{ codigo: color.hex }] : null)) || undefined;

export function Filters({
  data,
  filters,
  change,
}: {
  data: CatalogData;
  filters: CatalogFilters;
  change: (key: string, value: string) => void;
}) {
  const t = useTranslations("Catalog");
  const [shared, setShared] = useState("");
  const workshopLabelId = useId();
  const workshopOptions = [
    { value: ALL_WORKSHOPS, label: t("allWorkshops") },
    ...data.workshops.map((w) => ({ value: w.code, label: w.name })),
  ];
  // ECOMM-117: de menor a mayor, también las que añade el servidor (antes iban al final de la lista fija).
  const allSizes = sortSizes([...sizes, ...(data.filters.talla || [])]);
  const colors = (data.colors || []).filter((color) => color.value).sort((a, b) => a.name.localeCompare(b.name, "es"));
  return (
    <div className="catalog-filters space-y-7">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">{t("filterTitle")}</h2>
        <button
          type="button"
          className="text-sm underline"
          onClick={() => change("clear", "")}
        >
          {t("clear")}
        </button>
      </div>
      <section>
        <h3 className="catalog-label">{t("sizeHeading")}</h3>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {allSizes.map((size) => (
            <button
              key={size}
              className="catalog-chip font-mono"
              aria-pressed={filters.talla === size}
              onClick={() =>
                change("talla", filters.talla === size ? "" : size)
              }
            >
              {size}
            </button>
          ))}
        </div>
        <div className="mt-3">
          <Measurement
            chart={data.referenceSizes}
            apply={(size) => change("talla", size)}
          />
        </div>
      </section>
      {/* ECOMM-117: color, como en compra al detal. */}
      {colors.length > 0 && (
        <section>
          <h3 className="catalog-label">{t("colorHeading")}</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {colors.map((color) => (
              <button
                key={color.value}
                className="catalog-chip inline-flex items-center gap-2 text-left"
                aria-pressed={filters.color === color.value}
                onClick={() => change("color", filters.color === color.value ? "" : color.value)}
              >
                {swatch(color) && (
                  <span aria-hidden="true" className="size-4 shrink-0 rounded-full border border-foreground/25" style={{ background: swatch(color) }} />
                )}
                {color.name}
              </button>
            ))}
          </div>
        </section>
      )}
      {[
        [
          t("materialHeading"),
          "material",
          [...new Set([...materialLabels, ...(data.filters.capellada || [])])],
        ],
        [
          t("soleHeading"),
          "suela",
          [...new Set([...soleLabels, ...(data.filters.suela || [])])],
        ],
      ].map(([title, key, values]) => (
        <section key={String(key)}>
          <h3 className="catalog-label">{String(title)}</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {(values as string[]).map((value) => (
              <button
                key={value}
                className="catalog-chip text-left capitalize"
                aria-pressed={filters[key as "material" | "suela"] === value}
                onClick={() =>
                  change(
                    String(key),
                    filters[key as "material" | "suela"] === value ? "" : value,
                  )
                }
              >
                {/* El valor viaja al backend sin traducir; solo la etiqueta de TR y PU se traduce. */}
                {value === "tr"
                  ? t("soleTr")
                  : value === "pu"
                    ? t("solePu")
                    : value}
              </button>
            ))}
          </div>
        </section>
      ))}
      <div>
        <span id={workshopLabelId} className="catalog-label">{t("workshopHeading")}</span>
        <Select
          value={filters.taller || ALL_WORKSHOPS}
          onValueChange={(value) => change("taller", !value || value === ALL_WORKSHOPS ? "" : value)}
          items={workshopOptions}
        >
          <SelectTrigger
            aria-labelledby={workshopLabelId}
            className="mt-3 min-h-11 w-full bg-background text-sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {workshopOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={filters.stock}
          onChange={(e) => change("stock", e.target.checked ? "1" : "")}
        />
        {t("inStockOnly")}
      </label>
      <button
        className="catalog-chip flex w-full items-center justify-center gap-2"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.href);
            setShared(t("shareCopied"));
          } catch {
            setShared(t("shareFallback"));
          }
        }}
      >
        <Share2 className="size-4" />
        {t("share")}
      </button>
      <p role="status" className="text-xs text-muted-foreground">
        {shared}
      </p>
    </div>
  );
}
