"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
export interface ProofDraft {
  file: string;
  name: string;
  reference: string;
  institution: string;
  type: string;
}
const PreviewContext = createContext({
  demo: false,
  setDemo: (() => {}) as (demo: boolean) => void,
});
export function PurchaseProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
      }),
  );
  const [demo, setDemo] = useState(false);
  return (
    <QueryClientProvider client={client}>
      <PreviewContext value={{ demo, setDemo }}>
        {children}
      </PreviewContext>
    </QueryClientProvider>
  );
}

export const useCatalogPreview = () => useContext(PreviewContext);
