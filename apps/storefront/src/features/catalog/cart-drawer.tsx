"use client";
import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { ShoppingBag, Clock3, Minus, Plus, Trash2, Loader2, Store, Truck } from "lucide-react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { RollingNumber } from "@/components/ui/rolling-number";
import { EmptyBag } from "@/components/ui/empty-bag";
import { useCalmMotion } from "@/lib/use-calm-motion";
import { Link } from "@/platform/i18n/navigation";
import { catalogCart, changeCatalogCartLine, type CartOrder } from "./actions";
import { useCatalogPreview } from "./purchase";
import { reservationSecondsLeft } from "@/features/orders/reservation-clock.mjs";
import { money } from "./model";
import { useSignedIn } from "@/features/authentication/session-store";
import { useLoginRequired } from "@/features/authentication/login-required";
import { ProductThumbnail } from "@/features/shopping/widgets";
import { cartLineAttributes } from "./cart-line-model.mjs";

const LINE_LABELS = { color: "lineColor", talla: "lineSize", capellada: "lineUpper", suela: "lineSole" } as const;
function Clock({
  reservation,
}: {
  reservation: NonNullable<CartOrder>["marketplaceReservations"][number];
}) {
  const t = useTranslations("Catalog");
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const id = setInterval(() => setElapsed(performance.now() - started), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = reservationSecondsLeft(
    reservation.expiresAt,
    reservation.serverTime,
    elapsed,
  );
  if (seconds === 0)
    return (
      <span role="status" className="max-w-52 text-xs">
        {t("expired")}
      </span>
    );
  return (
    <span className="font-mono tabular-nums">
      {Math.floor(seconds / 60)
        .toString()
        .padStart(2, "0")}
      :{(seconds % 60).toString().padStart(2, "0")}
    </span>
  );
}
type CartLine = NonNullable<CartOrder>["lines"][number];
/** ECOMM-189: disminuir, aumentar o quitar un par desde el carrito lateral; el error del servidor queda junto al par. */
function LineQuantity({ line, onChanged }: { line: CartLine; onChanged: () => Promise<unknown> }) {
  const t = useTranslations("Catalog");
  const [busy, setBusy] = useState<"less" | "more" | "remove" | null>(null);
  const [error, setError] = useState("");
  const name = line.productVariant.product.name || line.productVariant.name;
  const change = async (kind: "less" | "more" | "remove", quantity: number) => {
    setBusy(kind);
    setError("");
    try {
      const result = await changeCatalogCartLine(line.id, quantity);
      if (result.error) setError(result.error);
      await onChanged();
    } catch {
      setError(t("cartLineError"));
    } finally {
      setBusy(null);
    }
  };
  const icon = (kind: "less" | "more" | "remove", Icon: typeof Minus) =>
    busy === kind ? (
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
    ) : (
      <Icon className="size-4" aria-hidden="true" />
    );
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2" aria-busy={busy !== null}>
        <div className="inline-flex items-center rounded-full border bg-background shadow-xs" role="group" aria-label={t("quantityOf", { name })}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 rounded-full"
            aria-label={t("decreaseLine", { name })}
            disabled={line.quantity <= 1 || (busy !== null && busy !== "less")}
            onClick={() => busy === null && change("less", line.quantity - 1)}
          >
            {icon("less", Minus)}
          </Button>
          <span className="min-w-8 text-center font-mono font-semibold tabular-nums" aria-live="polite">
            <span className="sr-only">{t("lineQuantity", { count: line.quantity })}</span>
            <span aria-hidden="true"><RollingNumber text={String(line.quantity)} /></span>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 rounded-full"
            aria-label={t("increaseLine", { name })}
            disabled={busy !== null && busy !== "more"}
            onClick={() => busy === null && change("more", line.quantity + 1)}
          >
            {icon("more", Plus)}
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-9 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={t("removeLine", { name })}
          disabled={busy !== null && busy !== "remove"}
          onClick={() => busy === null && change("remove", 0)}
        >
          {icon("remove", Trash2)}
          <span>{t("removeLineShort")}</span>
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
export function CartDrawer({
  demo: previewDemo = false,
  compact = false,
}: {
  demo?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations("Catalog");
  const calm = useCalmMotion();
  const { demo: catalogDemo } = useCatalogPreview();
  const demo = previewDemo || catalogDemo;
  const [open, setOpen] = useState(false);
  // ECOMM-115: el carrito es de clientes con sesión; sin ella, el ícono muestra el aviso para iniciar sesión.
  const signedIn = useSignedIn() === true;
  const { requireLogin, dialog: loginDialog } = useLoginRequired("cart");
  useEffect(() => {
    const listener = () => setOpen(true);
    window.addEventListener("calzarte:cart-open", listener);
    return () => window.removeEventListener("calzarte:cart-open", listener);
  }, []);
  const q = useQuery({
    queryKey: ["catalog-cart"],
    queryFn: catalogCart,
    enabled: !demo && signedIn,
    refetchInterval: open ? 10000 : 30000,
  });
  const order = demo || !signedIn ? null : q.data;
  // ECOMM-245: hasta que llega el carrito no se muestra «0»: sería una cifra falsa si ya tiene pares.
  const counting = !demo && signedIn && q.isPending;
  const groups = new Map<string, NonNullable<CartOrder>["lines"]>();
  for (const line of order?.lines || []) {
    const key = line.marketplaceWorkshop?.code || "Taller";
    groups.set(key, [...(groups.get(key) || []), line]);
  }
  if (!demo && !signedIn)
    return (
      <>
        <Button
          variant={compact ? "ghost" : "outline"}
          className="relative min-h-11"
          aria-label={t("cartCount", { count: 0 })}
          onClick={requireLogin}
        >
          <ShoppingBag className="size-5" />
          {!compact && <span className="hidden sm:inline">{t("cartName")}</span>}
          <span className="font-mono">0</span>
        </Button>
        {loginDialog}
      </>
    );
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next && !demo) void q.refetch();
      }}
    >
      <SheetTrigger
        render={<Button variant={compact ? "ghost" : "outline"} className="relative min-h-11" />}
        aria-label={counting ? t("cartName") : t("cartCount", { count: order?.totalQuantity || 0 })}
        aria-busy={counting || undefined}
      >
        <ShoppingBag className="size-5" />
        {!compact && <span className="hidden sm:inline">{t("cartName")}</span>}
        <span className="min-w-[1ch] font-mono">{counting ? "" : order?.totalQuantity || 0}</span>
        {order?.marketplaceReservations.some((r) => r.status === "PENDING") && (
          <span
            className="absolute -right-1 -top-1 inline-flex rounded-full bg-amber-100 p-1 text-amber-900"
            aria-label={t("pendingReservation")}
          >
            <Clock3 className="size-3" />
          </span>
        )}
      </SheetTrigger>
      {/* ECOMM-189: cabecera y pie fijos; solo los pares se desplazan entre ellos. El botón de cerrar es el del Sheet. */}
      <SheetContent className="flex flex-col gap-0 overflow-hidden data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="shrink-0 border-b pe-14">
          <SheetTitle className="text-lg font-semibold">
            {t("cartTitle")}{" "}
            {Boolean(order?.totalQuantity) && <span className="font-normal text-muted-foreground tabular-nums">({order?.totalQuantity})</span>}
          </SheetTitle>
          <SheetDescription>{t("cartHelp")}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5">
          {demo ? (
            <p>{t("demoOperations")}</p>
          ) : q.error ? (
            <p role="alert">
              {t("cartError")}{" "}
              <button className="underline" onClick={() => q.refetch()}>
                {t("retry")}
              </button>
            </p>
          ) : q.isLoading ? (
            <div className="space-y-3" aria-busy="true" role="status">
              <div className="h-20 animate-pulse rounded bg-muted motion-reduce:animate-none" />
              <div className="h-20 animate-pulse rounded bg-muted motion-reduce:animate-none" />
              <span className="sr-only">{t("loading")}</span>
            </div>
          ) : !order?.lines.length ? (
            <div className="flex h-full flex-col items-center justify-center py-8">
              {/* ECOMM-229: bolsa vacía que levanta la vista al llegar a «Explorar calzado». */}
              <EmptyBag
                title={t("cartEmptyTitle")}
                description={t("cartEmpty")}
                imageLabel={t("cartEmptyImage")}
                action={(peek) => (
                  <Link
                    href="/search"
                    className="catalog-cta inline-flex items-center justify-center"
                    onClick={() => setOpen(false)}
                    onPointerEnter={(event) => event.pointerType === "mouse" && peek(true)}
                    onPointerLeave={() => peek(false)}
                    onFocus={(event) => event.currentTarget.matches(":focus-visible") && peek(true)}
                    onBlur={() => peek(false)}
                  >
                    {t("browseFootwear")}
                  </Link>
                )}
              />
            </div>
          ) : (
            <>
              {[...groups].map(([id, lines]) => (
                <section key={id}>
                  <h3 className="flex items-center gap-2 border-b pb-2 text-sm font-semibold">
                    <Store className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    {lines[0].marketplaceWorkshop?.name ||
                      t("workshop", { id })}
                  </h3>
                  <ul>
                    <AnimatePresence initial={false}>
                    {lines.map((line) => {
                      const attributes = cartLineAttributes(line.productVariant.options);
                      return (
                        <m.li
                          key={line.id}
                          className="overflow-hidden text-sm"
                          initial={calm ? false : { opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={calm ? { opacity: 0 } : { opacity: 0, height: 0 }}
                          transition={{ duration: calm ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] }}
                        >
                        <div className="flex gap-3 border-b px-1 py-4">
                          <ProductThumbnail
                            src={line.productVariant.featuredAsset?.preview ?? line.productVariant.product.featuredAsset?.preview}
                            name={line.productVariant.name}
                          />
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-start justify-between gap-3">
                              <p className="min-w-0 break-words font-semibold leading-snug">
                                {line.productVariant.product.name || line.productVariant.name}
                              </p>
                              <span className="shrink-0 font-mono font-semibold">
                                <RollingNumber text={money(line.linePriceWithTax, order.currencyCode)} />
                              </span>
                            </div>
                            {/* ECOMM-140: características del par, como en el alistamiento de bodega. */}
                            {attributes.length > 0 && (
                              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                                {attributes.map((attribute) => (
                                  <div key={attribute.key} className="min-w-0">
                                    <dt className="text-muted-foreground">{t(LINE_LABELS[attribute.key])}</dt>
                                    <dd className="break-words font-medium">{attribute.value}</dd>
                                  </div>
                                ))}
                              </dl>
                            )}
                            <p className="font-mono text-xs text-muted-foreground">{line.productVariant.sku}</p>
                            <LineQuantity line={line} onChanged={() => q.refetch()} />
                          </div>
                        </div>
                        </m.li>
                      );
                    })}
                    </AnimatePresence>
                  </ul>
                </section>
              ))}
              {order.marketplaceReservations
                .filter((r) => r.status === "PENDING")
                .map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-primary p-3"
                  >
                    <span className="flex items-center gap-2 text-sm">
                      <Clock3 className="size-4" />
                      {t("reservation", { id: r.id })}
                    </span>
                    <Clock key={r.expiresAt + r.serverTime} reservation={r} />
                  </div>
                ))}
              {!order.marketplaceReservations.some(
                (r) => r.status === "PENDING",
              ) && <p className="rounded-xl bg-muted/70 p-3 text-sm">{t("cartReserveHelp")}</p>}
              <Link
                href="/cart"
                className="flex min-h-11 items-center justify-center text-sm underline underline-offset-4"
                onClick={() => setOpen(false)}
              >
                {t("editCart")}
              </Link>
            </>
          )}
        </div>
        {!demo && order && order.lines.length > 0 && (
          <div className="shrink-0 space-y-3 border-t bg-background p-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                {t("total")} · {t("lineQuantity", { count: order.totalQuantity })}
              </span>
              <strong className="font-mono text-2xl tabular-nums"><RollingNumber text={money(order.totalWithTax, order.currencyCode)} /></strong>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground" data-cart-shipping>
              <Truck className="size-3.5 shrink-0" aria-hidden="true" />
              {order.shippingLines.length
                ? t("cartShippingIncluded", { price: money(order.shippingWithTax, order.currencyCode) })
                : t("cartShippingLater")}
            </p>
            <Link
              href="/checkout"
              className="catalog-cta flex min-h-11 items-center justify-center"
              onClick={() => setOpen(false)}
            >
              {t("checkout")}
            </Link>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
