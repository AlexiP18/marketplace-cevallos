"use client";
import { useLocale, useTranslations } from "next-intl";
import { formatCm } from "@/features/products/size-guide";
import { useState } from "react";
import Image from "next/image";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Footprints, ShieldCheck, Store, ChevronRight, Minus, Plus } from "lucide-react";
import { Link } from "@/platform/i18n/navigation";
import { playFeedback } from "@/features/shopping/preferences";
import { addCatalogItems } from "../actions";
import { IdentificationPrompt } from "./identification-prompt";
import { useLoginRequired } from "@/features/authentication/login-required";
import { ProductWhatsappButton } from "@/features/seller/workshops/product-whatsapp";
import { stockState, curveValid, money, type CatalogVariant } from "../model";

export function ProductCard({
  variants,
  mode,
  demo,
}: {
  variants: CatalogVariant[];
  mode: string;
  demo: boolean;
}) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  const [selected, setSelected] = useState(
    variants.find((v) => (v.stockAvailable || 0) > 0)?.id || variants[0].id,
  );
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [target, setTarget] = useState(6);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const { requireLogin, dialog: loginDialog } = useLoginRequired();
  const [message, setMessage] = useState("");
  const [askIdentification, setAskIdentification] = useState(false);
  const [shake, setShake] = useState(false);
  const client = useQueryClient();
  const variant = variants.find((v) => v.id === selected) || variants[0];
  const state = stockState(variant.stockAvailable);
  const total = variants.reduce((n, v) => n + (counts[v.id] || 0), 0);
  const valid = curveValid(
    variants.map((v) => ({
      quantity: counts[v.id] || 0,
      stock: v.stockAvailable,
    })),
    target,
  );
  function adjust(v: CatalogVariant, delta: number) {
    const next = (counts[v.id] || 0) + delta;
    if (next < 0 || v.stockAvailable === null || next > v.stockAvailable) {
      playFeedback("error");
      setShake(true);
      setMessage(t("stockExceeded"));
      setTimeout(() => setShake(false), 250);
      return;
    }
    setCounts({ ...counts, [v.id]: next });
    playFeedback("click");
    setMessage("");
  }
  async function add() {
    if (demo) return;
    setBusy(true);
    setMessage("");
    try {
      const lines =
        mode === "b2b"
          ? variants
              .filter((v) => counts[v.id] > 0)
              .map((v) => ({ productVariantId: v.id, quantity: counts[v.id] }))
          : [{ productVariantId: variant.id, quantity: 1 }];
      const result = await addCatalogItems(lines, mode === "b2b" ? "b2b" : "b2c");
      if (result.requiresLogin) {
        requireLogin();
        return;
      }
      if (result.requiresIdentification) {
        setAskIdentification(true);
        return;
      }
      playFeedback(result.success ? "success" : "error");
      if (result.success) window.dispatchEvent(new Event("calzarte:cart-open"));
      setMessage(
        result.success
          ? t("added")
          : t("partialAdd", { message: result.message }),
      );
      await client.invalidateQueries({ queryKey: ["catalog-cart"] });
      await client.invalidateQueries({ queryKey: ["calzarte-catalog"] });
    } catch {
      playFeedback("error");
      setMessage(t("addFailed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className={`technical-card ${shake ? "stock-shake" : ""}`}>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <span
          className="min-w-0 truncate text-xs font-semibold"
          title={variant.channelCode}
        >
          <Store className="mr-1 inline size-3.5" />
          {variant.workshop}
        </span>
        {variant.municipalVerified && (
          <span title={t("verifiedTitle")}>
            <ShieldCheck className="size-4 text-[#C86428]" />
            <span className="sr-only">{t("verified")}</span>
          </span>
        )}
      </div>
      <div className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-[#F1EEE8]">
        {variant.image ? (
          <Image
            src={variant.image}
            alt={`${variant.name}, ${variant.color || t("handmade")}`}
            fill
            className="object-contain p-5"
            sizes="(max-width: 767px) 100vw, (max-width: 1200px) 50vw, 30vw"
            unoptimized
          />
        ) : (
          <div className="text-center text-slate-500">
            <Footprints className="mx-auto size-20 stroke-1" />
            <p className="mt-2 text-xs">{t("noPhoto")}</p>
          </div>
        )}
        <span className="absolute bottom-3 left-3 max-w-[90%] truncate border bg-white px-2 py-1 font-mono text-[10px] text-slate-900">
          {variant.sku}
        </span>
      </div>
      <div className="space-y-4 p-4">
        <div>
          <p className="catalog-label truncate">{variant.channelCode}</p>
          <h2 className="mt-2 font-display text-xl font-bold leading-tight">
            {variant.name}
          </h2>
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-y py-3 text-xs">
          <div>
            <dt className="text-muted-foreground">{t("sizeLength")}</dt>
            <dd className="mt-1 font-mono">
              EU {variant.size || "—"} ·{" "}
              {variant.lengthMm
                ? `${variant.lengthReference ? "≈ " : ""}${formatCm(variant.lengthMm, locale)} (${variant.lengthMm} mm)${variant.lengthReference ? ` · ${t("lengthReference")}` : ""}`
                : t("noMm")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("color")}</dt>
            <dd className="mt-1 capitalize">
              {variant.color || t("notPublished")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("upper")}</dt>
            <dd className="mt-1 capitalize">
              {variant.material || t("notPublished")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("sole")}</dt>
            <dd className="mt-1 uppercase">
              {variant.sole || t("notPublishedF")}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-muted-foreground">{t("storage")}</dt>
            <dd className="mt-1 break-all font-mono">
              {variant.shelves.join(" · ") || t("noShelf")}
            </dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`stock-signal stock-${state}`}>
            <span className="stock-dot" />
            {state === "unknown"
              ? t("availability")
              : state === "empty"
                ? t("soldOut")
                : state === "low"
                  ? t("lowStock", { count: variant.stockAvailable ?? 0 })
                  : t("availableStock", { count: variant.stockAvailable ?? 0 })}
          </span>
          <strong className="font-mono text-xl tabular-nums">
            {money(variant.priceWithTax, variant.currency)}
          </strong>
        </div>
        {mode === "b2c" ? (
          <>
            <fieldset>
              <legend className="mb-2 text-xs font-medium">
                {t("chooseSize")}
              </legend>
              {/* Cada taller usa su propia horma: se recuerda medir el pie (ECOMM-73). */}
              <p className="mb-2 text-xs text-muted-foreground">
                {t("measureReminder")}
              </p>
              <div className="grid grid-cols-4 gap-2">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    className="catalog-chip font-mono"
                    aria-label={t("sizeAvailability", {
                      size: v.size || "—",
                      count: v.stockAvailable ?? t("unknownStock"),
                    })}
                    aria-pressed={v.id === variant.id}
                    disabled={v.stockAvailable === 0}
                    onClick={() => {
                      setSelected(v.id);
                      playFeedback("click");
                    }}
                  >
                    {v.size || "—"}
                  </button>
                ))}
              </div>
            </fieldset>
            <button
              className="catalog-cta w-full"
              disabled={
                demo ||
                busy ||
                variant.stockAvailable === 0 ||
                variant.stockAvailable === null
              }
              onClick={add}
            >
              {busy ? t("adding") : t("reservePair")}
              <ArrowUpRight className="size-4" />
            </button>
          </>
        ) : (
          <>
            <button
              className="catalog-cta w-full"
              aria-expanded={expanded}
              onClick={() => {
                setExpanded(!expanded);
                playFeedback("click");
              }}
            >
              {t("buildCurve")}
              <Plus className="size-4" />
            </button>
            {expanded && (
              <section className="space-y-3 border p-3">
                <p className="text-xs text-muted-foreground">
                  {t("measureReminder")}
                </p>
                <div className="flex gap-2">
                  {[6, 12].map((n) => (
                    <button
                      key={n}
                      className="catalog-chip flex-1 font-mono"
                      aria-pressed={target === n}
                      onClick={() => setTarget(n)}
                    >
                      {t("pairs", { count: n })}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {variants.map((v) => (
                    <div key={v.id}>
                      <p className="mb-1 font-mono text-xs">
                        {t("sizeStock", {
                          size: v.size || "—",
                          count: v.stockAvailable ?? "—",
                        })}
                        {v.lengthMm ? ` · ${v.lengthReference ? "≈ " : ""}${formatCm(v.lengthMm, locale)}` : ""}
                      </p>
                      <div className="flex items-center border">
                        <button
                          aria-label={t("subtractSize", {
                            size: v.size || "—",
                          })}
                          disabled={!counts[v.id]}
                          onClick={() => adjust(v, -1)}
                        >
                          <Minus className="mx-auto size-3" />
                        </button>
                        <output className="min-w-5 flex-1 text-center font-mono">
                          {counts[v.id] || 0}
                        </output>
                        <button
                          aria-label={t("addSize", { size: v.size || "—" })}
                          disabled={
                            v.stockAvailable === 0 || v.stockAvailable === null
                          }
                          onClick={() => adjust(v, 1)}
                        >
                          <Plus className="mx-auto size-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="font-mono text-sm">
                  {total} / {t("pairs", { count: target })} ·{" "}
                  {money(
                    variants.reduce(
                      (n, v) => n + (counts[v.id] || 0) * v.priceWithTax,
                      0,
                    ),
                    variant.currency,
                  )}
                </p>
                <button
                  className="catalog-cta w-full"
                  disabled={demo || busy || !valid}
                  onClick={add}
                >
                  {busy ? t("adding") : t("addCurve")}
                </button>
                {askIdentification && (
                  <IdentificationPrompt
                    onSaved={() => {
                      setAskIdentification(false);
                      void add();
                    }}
                  />
                )}
                <p className="text-xs text-muted-foreground">
                  {t("wholesalePrice")}
                </p>
              </section>
            )}
          </>
        )}
        <p
          role="status"
          className="text-xs leading-relaxed text-muted-foreground"
        >
          {message || (demo ? t("demoDisabled") : t("reservationHelp"))}
        </p>
        {!demo && (
          <ProductWhatsappButton
            contact={variant.whatsapp}
            productName={variant.name}
            productSlug={variant.slug}
            wholesale={mode === "b2b" && total > 0 ? {
              // ECOMM-83: la curva armada (tallas con pares), el total, la imagen y los detalles del modelo.
              lines: variants.map((v) => ({ size: v.size || "—", quantity: counts[v.id] || 0 })),
              total: money(variants.reduce((n, v) => n + (counts[v.id] || 0) * v.priceWithTax, 0), variant.currency),
              image: variant.image,
              color: variant.color,
              material: variant.material,
              sole: variant.sole,
            } : null}
          />
        )}
        {!demo && (
          <Link
            href={`/product/${variant.slug}`}
            className="inline-flex min-h-11 items-center gap-2 text-sm underline"
          >
            {t("viewModel")}
            <ChevronRight className="size-3" />
          </Link>
        )}
      </div>
      {loginDialog}
    </article>
  );
}
