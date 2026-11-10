"use client";
import { useLocale, useTranslations } from "next-intl";
import { useCatalogPreview } from "./purchase";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Footprints,
  Ruler,
  ShieldCheck,
  Store,
  RefreshCw,
  ChevronRight,
  Share2,
  Minus,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Link } from "@/platform/i18n/navigation";
import { playFeedback } from "@/features/shopping/preferences";
import { refreshCatalog, addCatalogItems } from "./actions";
import {
  readFilters,
  recommendSize,
  stockState,
  curveValid,
  money,
  type CatalogData,
  type CatalogVariant,
  type CatalogFilters,
} from "./model";
const sizes = Array.from({ length: 11 }, (_, i) => String(i + 34));
const materialLabels = [
  "cuero graso",
  "cuero nobuck",
  "cuero liso",
  "charol",
  "gamuza",
];
const soleLabels = ["caucho vulcanizado", "tr", "pu", "eva ligera"];
function Measurement({ apply }: { apply: (value: string) => void }) {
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
function Filters({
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
          <Measurement apply={(size) => change("talla", size)} />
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
                {value === "tr"
                  ? "Termoplástico (TR)"
                  : value === "pu"
                    ? "Poliuretano (PU)"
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
function ProductCard({
  variants,
  mode,
  demo,
}: {
  variants: CatalogVariant[];
  mode: string;
  demo: boolean;
}) {
  const t = useTranslations("Catalog");
  const [selected, setSelected] = useState(
    variants.find((v) => (v.stockAvailable || 0) > 0)?.id || variants[0].id,
  );
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [target, setTarget] = useState(6);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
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
      const result = await addCatalogItems(lines);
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
              {variant.lengthMm ? `${variant.lengthMm} mm` : t("noMm")}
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
          <Link
            href={`/product/${variant.slug}`}
            className="inline-flex min-h-11 items-center gap-2 text-sm underline"
          >
            {t("viewModel")}
            <ChevronRight className="size-3" />
          </Link>
        )}
      </div>
    </article>
  );
}
export function Catalog({
  initial,
  initialParams,
}: {
  initial: CatalogData;
  initialParams: string;
}) {
  const t = useTranslations("Catalog");
  const locale = useLocale();
  const params = useSearchParams();
  const value = params.toString();
  const filters = readFilters(new URLSearchParams(value));
  const initialFilters = readFilters(new URLSearchParams(initialParams));
  const key = (f: CatalogFilters) => [
    f.talla,
    f.material,
    f.suela,
    f.taller,
    f.q,
    f.page,
    f.stock,
  ];
  const query = useQuery({
    queryKey: ["calzarte-catalog", locale, ...key(filters)],
    queryFn: () => refreshCatalog(value),
    initialData:
      JSON.stringify(key(filters)) === JSON.stringify(key(initialFilters))
        ? initial
        : undefined,
    staleTime: 10000,
    refetchInterval: 30000,
    retry: false,
  });
  const data = query.data || initial;
  const { setDemo } = useCatalogPreview();
  useEffect(() => {
    setDemo(data.demo);
    return () => setDemo(false);
  }, [data.demo, setDemo]);
  function change(name: string, next: string) {
    const search = new URLSearchParams(value);
    if (name === "clear") {
      for (const k of [
        "talla",
        "material",
        "suela",
        "taller",
        "q",
        "stock",
        "page",
      ])
        search.delete(k);
    } else {
      if (next) search.set(name, next);
      else search.delete(name);
      if (name !== "page") search.delete("page");
    }
    window.history.pushState(
      null,
      "",
      `${location.pathname}${search.size ? "?" + search.toString() : ""}`,
    );
    playFeedback("click");
  }
  const groups = new Map<string, CatalogVariant[]>();
  for (const v of data.items) {
    const k = [v.channelCode, v.productId, v.material, v.color, v.sole].join(
      "|",
    );
    groups.set(k, [...(groups.get(k) || []), v]);
  }
  return (
    <div className="catalog-shell">
      <div className="catalog-topbar">
        <div className="hidden md:block">
          <span className="catalog-label">CALZARTE / GAD CEVALLOS HUB</span>
          <p className="mt-1 text-xs text-muted-foreground">{t("origin")}</p>
        </div>
        <div
          className="purchase-mode"
          role="group"
          aria-label={t("purchaseMode")}
        >
          <button
            aria-pressed={filters.modo === "b2c"}
            onClick={() => change("modo", "b2c")}
          >
            {t("retail")}
            <span>{t("perPair")}</span>
          </button>
          <button
            aria-pressed={filters.modo === "b2b"}
            onClick={() => change("modo", "b2b")}
          >
            {t("wholesale")}
            <span>{t("curveDozen")}</span>
          </button>
        </div>
      </div>
      <section className="catalog-hero">
        <div>
          <p className="catalog-label">{t("heroEyebrow")}</p>
          <h1>
            {t("heroTitle")}
            <br />
            <span>{t("heroAccent")}</span>
          </h1>
          <p>{t("heroBody")}</p>
        </div>
        <dl className="catalog-metrics">
          <div>
            <dt>{t("workshopCount")}</dt>
            <dd>{data.workshops.length.toString().padStart(2, "0")}</dd>
          </div>
          <div>
            <dt>{t("variantCount")}</dt>
            <dd>{data.totalItems.toString().padStart(2, "0")}</dd>
          </div>
          <div>
            <dt>{t("preparation")}</dt>
            <dd className="!text-sm">{t("qrTraceable")}</dd>
          </div>
        </dl>
      </section>
      <div className="sync-bar">
        <span>
          <i className={data.demo ? "bg-amber-600" : "bg-emerald-600"} />
          {data.demo
            ? t("demoMode")
            : data.error
              ? t("offline")
              : t("connected")}
        </span>
        <span className="font-mono">
          {data.demo ? t("demoData") : t("apiTime", { ms: data.elapsedMs })} ·
          actualización cada 30 s
        </span>
      </div>
      {data.demo && (
        <p className="border-b border-amber-300 bg-amber-50 px-6 py-3 text-sm text-amber-900">
          {t("demoNotice")}
        </p>
      )}
      <div className="catalog-toolbar">
        <form
          className="flex min-w-0 max-w-xl flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            change("q", String(new FormData(e.currentTarget).get("q") || ""));
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">{t("search")}</span>
            <input
              name="q"
              className="min-h-11 w-full border bg-white px-3 text-slate-900"
              placeholder={t("searchPlaceholder")}
              defaultValue={filters.q}
              key={filters.q}
            />
          </label>
          <Button
            type="submit"
            variant="outline"
            size="icon"
            aria-label={t("search")}
          >
            <Search className="size-4" />
          </Button>
        </form>
        <Sheet>
          <SheetTrigger
            render={<Button variant="outline" className="lg:hidden" />}
          >
            <SlidersHorizontal className="size-4" />
            {t("filters")}
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[88svh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>{t("filterFootwear")}</SheetTitle>
              <SheetDescription>{t("filterHelp")}</SheetDescription>
            </SheetHeader>
            <div className="p-5">
              <Filters data={data} filters={filters} change={change} />
            </div>
          </SheetContent>
        </Sheet>
        <span className="hidden text-sm text-muted-foreground sm:inline">
          {t("modelsOnPage", { count: groups.size })}
        </span>
      </div>
      <div className="catalog-layout" id="talleres">
        <aside className="hidden lg:block">
          <div className="catalog-sidebar">
            <Filters data={data} filters={filters} change={change} />
          </div>
        </aside>
        <section aria-label={t("results")} aria-busy={query.isFetching}>
          {query.isPending ? (
            <div className="technical-grid">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="catalog-skeleton h-[36rem] border" />
              ))}
            </div>
          ) : data.error || query.error ? (
            <div className="border p-10" role="alert">
              <p>{data.error || t("apiError")}</p>
              <button
                className="catalog-cta mt-4"
                onClick={() => query.refetch()}
              >
                <RefreshCw className="size-4" />
                {t("retry")}
              </button>
            </div>
          ) : groups.size ? (
            <div className="technical-grid">
              {[...groups].map(([id, variants]) => (
                <ProductCard
                  key={id}
                  variants={variants}
                  mode={filters.modo}
                  demo={data.demo}
                />
              ))}
            </div>
          ) : (
            <div className="border p-10">
              <Footprints className="mb-5 size-10 text-primary" />
              <h2 className="font-display text-2xl font-bold">
                {t("emptyTitle")}
              </h2>
              <p className="mt-3 text-muted-foreground">{t("emptyHelp")}</p>
              <button
                className="catalog-cta mt-6"
                onClick={() => change("clear", "")}
              >
                {t("clearFilters")}
              </button>
            </div>
          )}
          <nav
            className="mt-6 flex items-center justify-between"
            aria-label={t("pages")}
          >
            <button
              className="catalog-chip"
              disabled={filters.page === 1}
              onClick={() => change("page", String(filters.page - 1))}
            >
              {t("previous")}
            </button>
            <span className="font-mono text-sm">
              {filters.page} / {Math.max(1, Math.ceil(data.totalItems / 60))}
            </span>
            <button
              className="catalog-chip"
              disabled={filters.page * 60 >= data.totalItems}
              onClick={() => change("page", String(filters.page + 1))}
            >
              {t("next")}
            </button>
          </nav>
        </section>
      </div>
    </div>
  );
}
