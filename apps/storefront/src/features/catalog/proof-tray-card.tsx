"use client";
import { useTranslations } from "next-intl";
import { m } from "motion/react";
import { Check, Loader2, RotateCw, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ProofCardStatus = "reading" | "compressing" | "done" | "error";
export interface ProofCard {
  key: string;
  name: string;
  size: number;
  kind: "PDF" | "IMG" | "ARCH";
  status: ProofCardStatus;
  /** 0 a 1; la compresión no informa avance y se muestra en movimiento. */
  progress: number;
  note: string;
}

export function proofKind(name: string, type = ""): ProofCard["kind"] {
  if (type === "application/pdf" || /\.pdf$/i.test(name)) return "PDF";
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic)$/i.test(name)) return "IMG";
  return "ARCH";
}

const KIND_CLASS = { PDF: "bg-red-700 text-white", IMG: "bg-blue-700 text-white", ARCH: "bg-muted-foreground text-background" } as const;

/** ECOMM-229: tarjeta de la bandeja del comprobante, del estilo «Upload Tray» de devl.dev. */
export function ProofTrayCard({ card, calm, onRetry, onRemove }: { card: ProofCard; calm: boolean; onRetry?: () => void; onRemove: () => void }) {
  const t = useTranslations("Catalog");
  const percent = Math.round(card.progress * 100);
  const busy = card.status === "reading" || card.status === "compressing";
  return (
    <m.li
      className={cn("relative flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3", card.status === "error" && "border-destructive/50 bg-destructive/5")}
      data-proof-card={card.status}
      aria-busy={busy || undefined}
      initial={calm ? { opacity: 0 } : { opacity: 0, y: -16, rotate: -3, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      exit={calm ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.94, transition: { duration: 0.18 } }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
    >
      <span aria-hidden="true" className={cn("relative flex h-10 w-8 shrink-0 items-end justify-center rounded-md pb-1.5 font-mono text-[9px] font-bold tracking-wide [clip-path:polygon(0_0,70%_0,100%_22%,100%_100%,0_100%)]", KIND_CLASS[card.kind])}>
        <span className="absolute top-0 right-0 size-2.5 rounded-bl-sm bg-background/35" />
        {card.kind}
      </span>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-medium">{card.name}</span>
          {card.status === "reading" && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{percent} %</span>}
        </div>
        {card.status !== "done" && (
          <div
            role="progressbar"
            aria-label={t("proofProgress", { name: card.name })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={card.status === "compressing" ? undefined : percent}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            {card.status === "compressing" ? (
              <span className="block h-full w-1/3 rounded-full bg-primary motion-safe:animate-[proof-sweep_1.1s_ease-in-out_infinite]" />
            ) : (
              <m.span
                className={cn("block h-full rounded-full", card.status === "error" ? "bg-destructive" : "bg-primary")}
                initial={false}
                animate={{ width: `${card.status === "error" ? Math.max(percent, 8) : percent}%` }}
                transition={{ duration: calm ? 0 : 0.2, ease: "easeOut" }}
              />
            )}
          </div>
        )}
        <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
          {card.status === "reading" && t("proofReading")}
          {card.status === "compressing" && (
            <span className="inline-flex items-center gap-1.5"><Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />{t("proofCompressing")}</span>
          )}
          {card.status === "done" && <span data-proof-compressed={card.note.includes("→") || undefined}>{card.note}</span>}
          {card.status === "error" && <span role="alert" className="text-destructive">{card.note}</span>}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {card.status === "done" && (
          <m.span
            aria-hidden="true"
            className="grid size-6 place-items-center rounded-full bg-success text-white dark:text-slate-950"
            initial={calm ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 520, damping: 26 }}
          >
            <Check className="size-3.5" strokeWidth={3} />
          </m.span>
        )}
        {onRetry && (
          <button type="button" onClick={onRetry} className="flex min-h-11 items-center gap-1 rounded-lg border bg-popover px-2.5 text-xs font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <RotateCw className="size-3.5" aria-hidden="true" />
            {t("proofRetry")}
          </button>
        )}
        <button type="button" onClick={onRemove} aria-label={t("proofRemove")} className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </m.li>
  );
}
