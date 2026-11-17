"use client";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { UploadCloud, FileCheck2, X } from "lucide-react";
import type { ProofDraft } from "./purchase";

/**
 * Comprobante controlado por quien lo usa: el checkout mantiene uno por taller. La entidad financiera sugiere las
 * instituciones activas del marketplace y admite otra escrita a mano (ECOMM-92).
 */
export function ProofUpload({
  proof,
  setProof,
  title,
  institutions = [],
}: {
  proof: ProofDraft | null;
  setProof: (proof: ProofDraft | null) => void;
  title?: string;
  institutions?: string[];
}) {
  const t = useTranslations("Catalog");
  const institutionList = useId();
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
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
    reader.onload = () =>
      setProof({
        file: String(reader.result),
        type: file.type,
        name: file.name,
        reference: proof?.reference || "",
        institution: proof?.institution || "",
      });
    reader.readAsDataURL(file);
  }
  return (
    <section className="proof-upload space-y-3" aria-label={t("proofLabel")}>
      <h3 className="font-display font-bold">{title ?? t("proofTitle")}</h3>
      <p className="text-sm text-muted-foreground">{t("proofHelp")}</p>
      <div
        className="border border-dashed p-5 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          read(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud className="mx-auto mb-2" aria-hidden />
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="min-h-11 underline"
        >
          {t("proofSelect")}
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
      {proof && (
        <>
          <div className="flex items-center gap-2 text-sm">
            <FileCheck2 className="size-4" />
            <span className="min-w-0 flex-1 truncate">{proof.name}</span>
            <button
              type="button"
              className="grid size-11 place-items-center"
              aria-label={t("proofRemove")}
              onClick={() => setProof(null)}
            >
              <X />
            </button>
          </div>
          {proof.type === "application/pdf" ? (
            <div>
              {/* Native PDF viewers provide isolation; iframe sandbox disables them. */}
              <iframe
                title={t("proofPdf")}
                src={proof.file}
                referrerPolicy="no-referrer"
                className="h-56 w-full border"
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
              className="max-h-48 w-full border object-contain"
            />
          )}
          <label className="block text-sm">
            {t("reference")}
            <input
              className="mt-1 min-h-11 w-full border bg-background p-2"
              maxLength={100}
              value={proof.reference}
              onChange={(e) =>
                setProof({ ...proof, reference: e.target.value })
              }
            />
          </label>
          <label className="block text-sm">
            {t("bank")}
            <input
              className="mt-1 min-h-11 w-full border bg-background p-2"
              maxLength={150}
              list={institutions.length ? institutionList : undefined}
              autoComplete="off"
              value={proof.institution}
              onChange={(e) =>
                setProof({ ...proof, institution: e.target.value })
              }
            />
          </label>
          {institutions.length > 0 && (
            <datalist id={institutionList}>
              {institutions.map((name) => <option key={name} value={name} />)}
            </datalist>
          )}
        </>
      )}
    </section>
  );
}
