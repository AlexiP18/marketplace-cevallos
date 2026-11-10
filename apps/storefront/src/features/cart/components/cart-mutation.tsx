"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

export function CartMutation({
  action,
  children,
}: {
  action: () => Promise<{ error?: string }>;
  children: ReactNode;
}) {
  const client = useQueryClient();
  const t = useTranslations("Cart");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      action={async () => {
        setPending(true);
        setError("");
        try {
          const result = await action();
          if (result.error) setError(result.error);
          await client.invalidateQueries({ queryKey: ["catalog-cart"] });
        } catch {
          setError(t("mutationFailed"));
        } finally {
          setPending(false);
        }
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {error && (
        <p role="alert" className="max-w-64 text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
