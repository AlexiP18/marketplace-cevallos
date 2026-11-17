"use client";
import { PurchaseModeSwitch } from "./purchase-mode-switch";
import { useLocale, useTranslations } from "next-intl";
import { useCatalogPreview } from "./purchase";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, Footprints, RefreshCw, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/platform/i18n/navigation";
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { playFeedback } from "@/features/shopping/preferences";
import { refreshCatalog } from "./actions";
import { CATALOG_MODELS_PER_PAGE, readFilters, type CatalogData, type CatalogVariant, type CatalogFilters } from "./model";
import { Filters } from "./components/filters";
import { ProductCard } from "./components/product-card";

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
  // Mayorista B2B: una tarjeta por modelo y la combinación se elige en ella (ECOMM-98). Al detal: una por combinación.
  const groups = new Map<string, CatalogVariant[]>();
  for (const v of data.items) {
    const k = (
      filters.modo === "b2b"
        ? [v.channelCode, v.productId]
        : [v.channelCode, v.productId, v.material, v.color, v.sole]
    ).join("|");
    groups.set(k, [...(groups.get(k) || []), v]);
  }
  const modelsOnPage = new Set(data.items.map((v) => `${v.channelCode}|${v.productId}`)).size;
  const totalPages = Math.max(1, Math.ceil(data.totalModels / CATALOG_MODELS_PER_PAGE));
  return (
    <div className="catalog-shell">
      <div className="catalog-topbar">
        <div className="hidden md:block">
          <span className="catalog-label">CALZARTE / GAD CEVALLOS HUB</span>
          <p className="mt-1 text-xs text-muted-foreground">{t("origin")}</p>
        </div>
        <PurchaseModeSwitch />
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
          {data.demo ? t("demoData") : t("apiTime", { ms: data.elapsedMs })} ·{" "}
          {t("refreshInterval")}
        </span>
      </div>
      {data.demo && (
        <p className="border-b border-amber-300 bg-amber-50 px-6 py-3 text-sm text-amber-900">
          {t("demoNotice")}
        </p>
      )}
      {/* ECOMM-93: en Mayorista B2B no hay precios; se negocian con cada taller y cotizar exige cédula o RUC. */}
      {filters.modo === "b2b" && (
        <aside className="wholesale-notice" aria-labelledby="wholesale-notice-title">
          <Handshake className="size-6 shrink-0" aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <h2 id="wholesale-notice-title" className="font-display text-base font-bold">{t("wholesaleNoticeTitle")}</h2>
            <p className="text-sm">{t("wholesaleNoticeBody")}</p>
            <p className="text-sm">
              {t("wholesaleNoticeIdentification")}{" "}
              <Link href="/account/profile" className="font-semibold underline underline-offset-4">{t("wholesaleNoticeAccount")}</Link>
            </p>
          </div>
        </aside>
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
          {t("modelsOnPage", { count: modelsOnPage })}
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
                  modelVariants={variants}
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
              {filters.page} / {totalPages}
            </span>
            <button
              className="catalog-chip"
              disabled={filters.page >= totalPages}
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
