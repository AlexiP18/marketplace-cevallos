"use client";
import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, Clock3 } from "lucide-react";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Link } from "@/platform/i18n/navigation";
import { catalogCart, type CartOrder } from "./actions";
import { useCatalogPreview } from "./purchase";
import { reservationSecondsLeft } from "@/features/orders/reservation-clock.mjs";
import { money } from "./model";
import { ProofUpload } from "./proof-upload";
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
export function CartDrawer({
  demo: previewDemo = false,
  compact = false,
}: {
  demo?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations("Catalog");
  const { demo: catalogDemo } = useCatalogPreview();
  const demo = previewDemo || catalogDemo;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const listener = () => setOpen(true);
    window.addEventListener("calzarte:cart-open", listener);
    return () => window.removeEventListener("calzarte:cart-open", listener);
  }, []);
  const q = useQuery({
    queryKey: ["catalog-cart"],
    queryFn: catalogCart,
    enabled: !demo,
    refetchInterval: open ? 10000 : 30000,
  });
  const order = demo ? null : q.data;
  const groups = new Map<string, NonNullable<CartOrder>["lines"]>();
  for (const line of order?.lines || []) {
    const key = line.marketplaceWorkshop?.code || "Taller";
    groups.set(key, [...(groups.get(key) || []), line]);
  }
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
        aria-label={t("cartCount", { count: order?.totalQuantity || 0 })}
      >
        <ShoppingBag className="size-5" />
        {!compact && <span className="hidden sm:inline">{t("cartName")}</span>}
        <span className="font-mono">{order?.totalQuantity || 0}</span>
        {order?.marketplaceReservations.some((r) => r.status === "PENDING") && (
          <span
            className="absolute -right-1 -top-1 inline-flex rounded-full bg-amber-100 p-1 text-amber-900"
            aria-label={t("pendingReservation")}
          >
            <Clock3 className="size-3" />
          </span>
        )}
      </SheetTrigger>
      <SheetContent className="flex flex-col overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{t("cartTitle")}</SheetTitle>
          <SheetDescription>{t("cartHelp")}</SheetDescription>
        </SheetHeader>
        <div className="space-y-6 p-5">
          {demo ? (
            <p>{t("demoOperations")}</p>
          ) : q.error ? (
            <p role="alert">
              {t("cartError")}{" "}
              <button className="underline" onClick={() => q.refetch()}>
                {t("retry")}
              </button>
            </p>
          ) : !order?.lines.length ? (
            <p>{t("cartEmpty")}</p>
          ) : (
            <>
              {[...groups].map(([id, lines]) => (
                <section key={id} className="border">
                  <h3 className="border-b bg-muted p-3 font-display font-bold">
                    {lines[0].marketplaceWorkshop?.name ||
                      t("workshop", { id })}
                  </h3>
                  <ul>
                    {lines.map((line) => (
                      <li key={line.id} className="border-b p-3 text-sm">
                        <p>{line.productVariant.name}</p>
                        <div className="mt-1 flex justify-between font-mono text-xs">
                          <span>
                            {line.productVariant.sku} ·{" "}
                            {t("pairs", { count: line.quantity })}
                          </span>
                          <span>
                            {money(line.linePriceWithTax, order.currencyCode)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {order.marketplaceReservations
                .filter((r) => r.status === "PENDING")
                .map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between border border-primary p-3"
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
              ) && <p className="border p-3 text-sm">{t("cartReserveHelp")}</p>}
              <div className="flex justify-between font-mono text-xl">
                <span>{t("total")}</span>
                <strong>{money(order.totalWithTax, order.currencyCode)}</strong>
              </div>
              {order.lines.every(
                (l) => l.marketplaceWorkshop?.acceptsManualPayment,
              ) && <ProofUpload />}
              <Link
                href="/checkout"
                className="catalog-cta flex min-h-11 items-center justify-center"
                onClick={() => setOpen(false)}
              >
                {t("checkout")}
              </Link>
              <Link
                href="/cart"
                className="block min-h-11 text-center underline"
                onClick={() => setOpen(false)}
              >
                {t("editCart")}
              </Link>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
