"use client";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { UploadCloud, FileCheck2, X } from "lucide-react";
import type { ProofDraft } from "./purchase";

/**
 * Comprobante controlado por quien lo usa: el checkout mantiene uno por taller. La entidad financiera sugiere las
 * instituciones activas del marketplace y admite otra escrita a mano (ECOMM-92).
 *
 * ECOMM-133: archivo, referencia y entidad son obligatorios y están siempre a la vista; `errors` marca los que faltan
 * y el foco va al primero, con el mensaje junto a su campo.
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
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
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
  function read(file?: File) {
    if (!file) return;
    setError("");
    if (
      !["image/png", "image/jpeg", "application/pdf"].includes(file.type) ||
      file.size > 524288
    ) {
      setError(t("proofTypeError"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setError(t("proofReadError"));
    reader.onload = () => setProof(draft({ file: String(reader.result), type: file.type, name: file.name }));
    reader.readAsDataURL(file);
  }
  return (
    <section className="proof-upload space-y-3" aria-label={t("proofLabel")}>
      <h3 className="font-display font-bold">{title ?? t("proofTitle")}</h3>
      <p className="text-sm text-muted-foreground">{t("proofHelp")}</p>
      <p className="text-xs text-muted-foreground">{t("proofRequiredHint")}</p>
      <div
        className={`rounded-lg border border-dashed p-5 text-center transition-colors ${dragging ? "border-primary bg-primary/5" : ""} ${errors.file ? "border-destructive" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          read(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud className="mx-auto mb-2" aria-hidden="true" />
        <button
          ref={selectButton}
          type="button"
          onClick={() => input.current?.click()}
          className="min-h-11 rounded-md px-3 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-describedby={errors.file ? `${id}-file-error` : undefined}
        >
          {t("proofSelect")} <span aria-hidden="true">*</span>
        </button>
        <input
          ref={input}
          type="file"
          tabIndex={-1}
          className="sr-only"
          aria-label={t("proofFile")}
          accept="image/png,image/jpeg,application/pdf"
          onChange={(e) => read(e.target.files?.[0])}
        />
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {errors.file && !error && (
        <p id={`${id}-file-error`} role="alert" className="text-sm text-destructive">{t("proofFileRequired")}</p>
      )}
      {proof?.file && (
        <div data-openreplay-hidden="" className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <FileCheck2 className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{proof.name}</span>
            <button
              type="button"
              className="grid size-11 place-items-center rounded-md hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
              aria-label={t("proofRemove")}
              onClick={() => {
                if (input.current) input.current.value = "";
                setProof(draft({ file: "", type: "", name: "" }));
              }}
            >
              <X aria-hidden="true" />
            </button>
          </div>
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
