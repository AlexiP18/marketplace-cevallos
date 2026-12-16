"use client";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { useCalmMotion } from "@/lib/use-calm-motion";
import { cn } from "@/lib/utils";
import { ProofTrayCard, proofKind, type ProofCard } from "./proof-tray-card";
import { UploadCloud } from "lucide-react";
import type { ProofDraft } from "./purchase";
import { kilobytes, proofFilePlan } from "./proof-rules.mjs";
import { compressProofImage } from "./proof-compress";

/**
 * Comprobante controlado por quien lo usa: el checkout mantiene uno por taller. La entidad financiera sugiere las
 * instituciones activas del marketplace y admite otra escrita a mano (ECOMM-92).
 *
 * ECOMM-133: archivo, referencia y entidad son obligatorios y están siempre a la vista; `errors` marca los que faltan
 * y el foco va al primero, con el mensaje junto a su campo.
 *
 * ECOMM-192: un solo archivo por comprobante. Una foto o captura de más de 300 KB se comprime en el navegador antes de
 * guardarla en el borrador, así que se envía y se almacena la versión comprimida. Un PDF mantiene el tope de 512 KB.
 */
export function ProofUpload({
  proof,
  setProof,
  title,
  institutions = [],
  errors = {},
}: {
  proof: ProofDraft | null;
  setProof: (proof: ProofDraft | null) => void;
  title?: string;
  institutions?: string[];
  errors?: Partial<Record<"file" | "reference" | "institution", true>>;
}) {
  const t = useTranslations("Catalog");
  const id = useId();
  const institutionList = `${id}-institutions`;
  const calm = useCalmMotion();
  const [dragging, setDragging] = useState(false);
  const [card, setCard] = useState<ProofCard | null>(null);
  const depth = useRef(0);
  const source = useRef<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const selectButton = useRef<HTMLButtonElement>(null);
  const referenceInput = useRef<HTMLInputElement>(null);
  const institutionInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // Lleva al primer campo con error para que se vea el mensaje, aunque el botón quede más abajo.
    const first = errors.file ? selectButton.current : errors.reference ? referenceInput.current : errors.institution ? institutionInput.current : null;
    first?.focus();
  }, [errors]);
  const draft = (patch: Partial<ProofDraft>): ProofDraft => ({ file: "", type: "", name: "", reference: "", institution: "", ...proof, ...patch });
  const fail = (base: Omit<ProofCard, "status" | "progress" | "note">, note: string, progress = 0) => setCard({ ...base, status: "error", progress, note });
  async function read(files?: FileList | File[] | null) {
    const file = files?.[0];
    if (!file) return;
    const base = { key: `${file.name}-${file.size}-${file.lastModified}-${Date.now()}`, name: file.name, size: file.size, kind: proofKind(file.name, file.type) };
    const plan = proofFilePlan(files);
    if (plan === "too-many") return fail(base, t("proofSingleFile"));
    if (plan === "type") return fail(base, t("proofTypeError"));
    if (plan === "pdf-too-large") return fail(base, t("proofPdfTooLarge"));
    if (plan === "image-too-large") return fail(base, t("proofImageTooLarge"));
    source.current = file;
    if (plan === "compress") {
      setCard({ ...base, status: "compressing", progress: 0, note: "" });
      try {
        const result = await compressProofImage(file);
        setProof(draft({ file: result.dataUrl, type: "image/jpeg", name: file.name.replace(/\.[^.]+$/, "") + ".jpg" }));
        setCard({ ...base, status: "done", progress: 1, note: t("proofCompressed", { from: kilobytes(file.size), to: kilobytes(result.size) }) });
      } catch {
        fail(base, t("proofCompressError"));
      }
      return;
    }
    setCard({ ...base, status: "reading", progress: 0, note: "" });
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable) setCard((current) => current && current.key === base.key ? { ...current, progress: event.loaded / event.total } : current);
    };
    reader.onerror = () => setCard((current) => current && current.key === base.key ? { ...current, status: "error", note: t("proofReadError") } : current);
    reader.onload = () => {
      setProof(draft({ file: String(reader.result), type: file.type, name: file.name }));
      setCard({ ...base, status: "done", progress: 1, note: t("proofReady", { size: kilobytes(file.size) }) });
    };
    reader.readAsDataURL(file);
  }
  const compressing = card?.status === "compressing";
  // Un borrador que ya tenía archivo (al volver al paso) se muestra como listo.
  const shown: ProofCard | null = card ?? (proof?.file ? { key: `draft-${proof.name}`, name: proof.name, size: 0, kind: proofKind(proof.name, proof.type), status: "done", progress: 1, note: t("proofReady", { size: kilobytes(Math.round((proof.file.length - proof.file.indexOf(",") - 1) * 0.75)) }) } : null);
  return (
    <section className="proof-upload space-y-3" aria-label={t("proofLabel")}>
      <h3 className="font-display font-bold">{title ?? t("proofTitle")}</h3>
      <p className="text-sm text-muted-foreground">{t("proofHelp")}</p>
      <p className="text-xs text-muted-foreground">{t("proofRequiredHint")}</p>
      {/* ECOMM-229: bandeja de carga al estilo «Upload Tray»: zona para soltar y una tarjeta con el avance real de la
          lectura o la compresión en este equipo, reintento y quitar. El envío sigue a cargo de «Enviar». */}
      <div
        className={cn("proof-tray-drop group relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed bg-card px-5 py-6 text-center transition-[border-color,background-color] duration-200 ease-out hover:border-ring/60", dragging && "border-primary bg-accent", errors.file && !dragging && "border-destructive")}
        onClick={() => input.current?.click()}
        onDragEnter={(e) => { e.preventDefault(); depth.current += 1; setDragging(true); }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => { e.preventDefault(); depth.current = Math.max(0, depth.current - 1); if (!depth.current) setDragging(false); }}
        onDrop={(e) => {
          e.preventDefault();
          depth.current = 0;
          setDragging(false);
          void read(e.dataTransfer.files);
        }}
      >
        <m.span
          aria-hidden="true"
          className={cn("grid size-11 place-items-center rounded-full transition-colors duration-200", dragging ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}
          animate={dragging && !calm ? { y: -6, scale: 1.08 } : { y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
        >
          <UploadCloud className="size-5" />
        </m.span>
        <span className="text-sm font-medium">
          {dragging ? t("proofDropRelease") : <>{t("proofDropHere")}{" "}
            <button
              ref={selectButton}
              type="button"
              onClick={(e) => { e.stopPropagation(); input.current?.click(); }}
              className="min-h-6 rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              aria-describedby={errors.file ? `${id}-file-error ${id}-file-hint` : `${id}-file-hint`}
              aria-busy={compressing || undefined}
            >
              {t("proofBrowse")}
            </button>{" "}<span aria-hidden="true">*</span></>}
        </span>
        <span id={`${id}-file-hint`} className="text-xs text-muted-foreground">{t("proofFileHint")}</span>
        <input
          ref={input}
          type="file"
          tabIndex={-1}
          className="sr-only"
          aria-label={t("proofFile")}
          accept="image/png,image/jpeg,image/webp,application/pdf"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => { void read(e.target.files); e.target.value = ""; }}
        />
      </div>
      {errors.file && !card && !proof?.file && (
        <p id={`${id}-file-error`} role="alert" className="text-sm text-destructive">{t("proofFileRequired")}</p>
      )}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2" aria-label={t("proofTray")}>
        <AnimatePresence initial={false}>
          {shown && <ProofTrayCard
            key={shown.key}
            card={shown}
            calm={calm}
            onRetry={shown.status === "error" && source.current ? () => void read([source.current as File]) : undefined}
            onRemove={() => {
              if (input.current) input.current.value = "";
              setCard(null);
              source.current = null;
              setProof(draft({ file: "", type: "", name: "" }));
            }}
          />}
        </AnimatePresence>
      </ul>
      {proof?.file && (
        <div data-openreplay-hidden="" className="space-y-2">
          {proof.type === "application/pdf" ? (
            <div>
              {/* Native PDF viewers provide isolation; iframe sandbox disables them. */}
              <iframe
                title={t("proofPdf")}
                src={proof.file}
                referrerPolicy="no-referrer"
                className="h-56 w-full rounded-md border"
              />
              <a
                href={proof.file}
                download={proof.name}
                className="inline-flex min-h-11 items-center text-sm underline"
              >
                {t("downloadPreview")}
              </a>
            </div>
          ) : (
            <img
              src={proof.file}
              alt={t("proofImage")}
              className="max-h-48 w-full rounded-md border bg-white object-contain"
            />
          )}
        </div>
      )}
      <label className="block text-sm font-medium" htmlFor={`${id}-reference`}>
        {t("reference")} <span aria-hidden="true">*</span>
      </label>
      <input
        ref={referenceInput}
        id={`${id}-reference`}
        data-openreplay-obscured=""
        className="-mt-2 min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary aria-[invalid=true]:border-destructive"
        maxLength={100}
        required
        aria-required="true"
        aria-invalid={errors.reference || undefined}
        aria-describedby={errors.reference ? `${id}-reference-error` : undefined}
        value={proof?.reference ?? ""}
        onChange={(e) => setProof(draft({ reference: e.target.value }))}
      />
      {errors.reference && <p id={`${id}-reference-error`} className="-mt-2 text-sm text-destructive">{t("referenceRequired")}</p>}
      <label className="block text-sm font-medium" htmlFor={`${id}-institution`}>
        {t("bank")} <span aria-hidden="true">*</span>
      </label>
      <input
        ref={institutionInput}
        id={`${id}-institution`}
        data-openreplay-obscured=""
        className="-mt-2 min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary aria-[invalid=true]:border-destructive"
        maxLength={150}
        required
        aria-required="true"
        aria-invalid={errors.institution || undefined}
        aria-describedby={errors.institution ? `${id}-institution-error` : undefined}
        list={institutions.length ? institutionList : undefined}
        autoComplete="off"
        value={proof?.institution ?? ""}
        onChange={(e) => setProof(draft({ institution: e.target.value }))}
      />
      {errors.institution && <p id={`${id}-institution-error`} className="-mt-2 text-sm text-destructive">{t("bankRequired")}</p>}
      {institutions.length > 0 && (
        <datalist id={institutionList}>
          {institutions.map((name) => <option key={name} value={name} />)}
        </datalist>
      )}
    </section>
  );
}
