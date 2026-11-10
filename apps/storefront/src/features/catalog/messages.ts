import type { MessageLoaders } from "@/platform/i18n/messages";
export const catalogMessageLoaders: MessageLoaders = {
  es: () => import("./messages/es.json"),
  en: () => import("./messages/en.json"),
  de: () => import("./messages/de.json"),
};
