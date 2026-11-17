"use client";
import { useId, useState, useTransition } from "react";
import { IdCard } from "lucide-react";
import { useTranslations } from "next-intl";
import { saveCustomerIdentification } from "@/features/account/identity";
import { ecuadorIdErrorCode, formatEcuadorId, type EcuadorIdError } from "@/lib/ecuador-id";

const CODES: readonly string[] = ["format", "province", "thirdDigit", "verifier", "establishment"];

/**
 * Cotización Mayorista B2B (ECOMM-93): si el cliente no tiene cédula o RUC válida, la pide en la misma tarjeta y la
 * guarda en su cuenta (el servidor la valida). Después ya puede cotizar por WhatsApp sin perder la curva armada.
 */
export function IdentificationPrompt({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations("Catalog");
  const errors = useTranslations("Errors");
  const common = useTranslations("Common");
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const describe = (code: string) => (CODES.includes(code) ? errors(`ecuadorId.${code as EcuadorIdError}`) : code || errors("unexpectedError"));

  return (
    <form
      className="space-y-2 rounded-md border border-[#C86428]/40 bg-[#C86428]/5 p-3 text-sm"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const code = ecuadorIdErrorCode(value) ?? (value ? null : "format");
        if (code) return setError(describe(code));
        startTransition(async () => {
          const result = await saveCustomerIdentification(value);
          if (!result.ok) return setError(describe(result.error));
          setError("");
          onSaved();
        });
      }}
    >
      <p className="flex items-center gap-2 font-semibold">
        <IdCard className="size-4 shrink-0" aria-hidden="true" />
        {t("identificationTitle")}
      </p>
      <p className="text-xs text-muted-foreground">{t("identificationBody")}</p>
      <label htmlFor={`${id}-value`} className="block text-xs font-medium">
        {t("identificationLabel")}
      </label>
      <input
        id={`${id}-value`}
        inputMode="numeric"
        autoComplete="off"
        placeholder={common("ecuadorIdPlaceholder")}
        className="min-h-11 w-full border bg-background px-3 font-mono"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => setValue(formatEcuadorId(event.target.value))}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <button type="submit" className="catalog-cta w-full" disabled={pending}>
        {pending ? t("identificationSaving") : t("identificationSave")}
      </button>
    </form>
  );
}
