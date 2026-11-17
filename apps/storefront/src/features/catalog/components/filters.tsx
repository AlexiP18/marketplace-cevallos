"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Share2 } from "lucide-react";
import { type CatalogData, type CatalogFilters } from "../model";
import { Measurement } from "./measurement";
import { sizes, materialLabels, soleLabels } from "./footwear-options";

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
  const allSizes = [...new Set([...sizes, ...(data.filters.talla || [])])];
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
      <label className="block">
        <span className="catalog-label">{t("workshopHeading")}</span>
        <select
          className="mt-3 min-h-11 w-full border bg-background p-2 text-sm"
          value={filters.taller}
          onChange={(e) => change("taller", e.target.value)}
        >
          <option value="">{t("allWorkshops")}</option>
          {data.workshops.map((w) => (
            <option key={w.code} value={w.code}>
              {w.name}
            </option>
          ))}
        </select>
      </label>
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
