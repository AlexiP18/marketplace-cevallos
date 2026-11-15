"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type PayPalButtons = { render: (container: HTMLElement) => Promise<void>; close?: () => Promise<void> };
type PayPalNamespace = {
  Buttons: (options: {
    style?: Record<string, string>;
    createOrder: () => Promise<string>;
    onApprove: (data: { orderID: string }) => Promise<void>;
    onCancel?: () => void;
    onError?: (error: unknown) => void;
  }) => PayPalButtons;
};

export interface PayPalButtonConfig {
  clientId: string;
  currencyCode: string;
}

const loading = new Map<string, Promise<PayPalNamespace>>();

/**
 * Carga el SDK oficial de PayPal. Cada taller tiene su propio Client ID, así que cada SDK se
 * registra en su propio espacio de nombres (`data-namespace`) para convivir en la misma página.
 */
function loadPayPalSdk(config: PayPalButtonConfig): Promise<PayPalNamespace> {
  const namespace = `paypal_${config.clientId.replace(/[^A-Za-z0-9]/g, "").slice(0, 24)}_${config.currencyCode}`;
  const cached = loading.get(namespace);
  if (cached) return cached;
  const promise = new Promise<PayPalNamespace>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(config.clientId)}&currency=${encodeURIComponent(config.currencyCode)}&intent=capture&components=buttons`;
    script.async = true;
    script.dataset.namespace = namespace;
    script.onload = () => {
      const paypal = (window as unknown as Record<string, PayPalNamespace | undefined>)[namespace];
      if (paypal) resolve(paypal);
      else reject(new Error("PayPal SDK"));
    };
    script.onerror = () => {
      loading.delete(namespace);
      reject(new Error("PayPal SDK"));
    };
    document.head.appendChild(script);
  });
  loading.set(namespace, promise);
  return promise;
}

/**
 * Botón de PayPal de un taller. `createOrder` crea el pedido de PayPal en el servidor por la parte
 * de ese taller; `onApprove` pide al servidor capturarlo, verificarlo y registrar el pago.
 */
export function PayPalButton({
  config,
  disabled,
  createOrder,
  onApprove,
  onError,
}: {
  config: PayPalButtonConfig;
  disabled?: boolean;
  createOrder: () => Promise<string>;
  onApprove: (paypalOrderId: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const t = useTranslations("Checkout");
  const container = useRef<HTMLDivElement>(null);
  const handlers = useRef({ createOrder, onApprove, onError });
  handlers.current = { createOrder, onApprove, onError };
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let buttons: PayPalButtons | undefined;
    let active = true;
    loadPayPalSdk(config)
      .then((paypal) => {
        if (!active || !container.current) return;
        container.current.innerHTML = "";
        buttons = paypal.Buttons({
          style: { layout: "vertical", label: "pay" },
          createOrder: () => handlers.current.createOrder(),
          onApprove: (data) => handlers.current.onApprove(data.orderID),
          onCancel: () => handlers.current.onError(t("paypalCancelled")),
          onError: () => handlers.current.onError(t("paypalError")),
        });
        return buttons.render(container.current);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      void buttons?.close?.();
    };
  }, [config.clientId, config.currencyCode, t]);

  if (failed) return <p role="alert" className="text-sm text-destructive">{t("paypalUnavailable")}</p>;
  return <div ref={container} aria-busy={disabled} className={disabled ? "pointer-events-none opacity-50" : undefined} />;
}
