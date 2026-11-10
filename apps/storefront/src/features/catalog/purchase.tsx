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
const DraftContext = createContext<{
  proof: ProofDraft | null;
  setProof: (p: ProofDraft | null) => void;
}>({ proof: null, setProof: () => {} });
export function PurchaseProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
      }),
  );
  const [demo, setDemo] = useState(false);
  const [proof, setProof] = useState<ProofDraft | null>(null);
  return (
    <QueryClientProvider client={client}>
      <PreviewContext value={{ demo, setDemo }}>
        <DraftContext value={{ proof, setProof }}>{children}</DraftContext>
      </PreviewContext>
    </QueryClientProvider>
  );
}
export const useProofDraft = () => useContext(DraftContext);

export const useCatalogPreview = () => useContext(PreviewContext);
