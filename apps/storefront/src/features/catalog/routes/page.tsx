import { getRouteLocale } from "@/platform/i18n/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { loadCatalog } from "../data";
import { readFilters } from "../model";
import { Catalog } from "../store";
export async function generateMetadata() {
  const t = await getTranslations({
    locale: await getRouteLocale(),
    namespace: "Catalog",
  });
  return { title: t("metadataTitle"), description: t("metadataDescription") };
}
async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const values = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (typeof value === "string") params.set(key, value);
  return (
    <Catalog
      initial={await loadCatalog(readFilters(params))}
      initialParams={params.toString()}
    />
  );
}
export default async function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations({
    locale: await getRouteLocale(),
    namespace: "Catalog",
  });
  return (
    <Suspense
      fallback={
        <div className="catalog-shell p-10" role="status">
          {t("loading")}
        </div>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
