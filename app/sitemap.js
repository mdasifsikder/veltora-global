import { adminDb } from "../lib/server-admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://veltora-global.vercel.app";
  const now = new Date();
  const staticRoutes = [
    ["", "daily", 1],
    ["/about", "monthly", 0.5],
    ["/contact", "monthly", 0.4],
    ["/policies", "monthly", 0.5],
    ["/privacy", "yearly", 0.3],
    ["/terms", "yearly", 0.3],
    ["/guides", "monthly", 0.7],
    ["/guides/product-research", "monthly", 0.7],
    ["/guides/compare-sellers", "monthly", 0.7],
    ["/guides/shop-safely", "monthly", 0.7],
  ];
  const entries = staticRoutes.map(([path, changeFrequency, priority]) => ({
    url: base + path,
    lastModified: now,
    changeFrequency,
    priority,
  }));

  try {
    const { data, error } = await adminDb()
      .from("products")
      .select("id,created_at,affiliate_url")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (!error) {
      for (const product of data || []) {
        if (!product.id || !/^https:\/\//i.test(product.affiliate_url || "")) continue;
        entries.push({
          url: base + "/product/" + product.id,
          lastModified: product.created_at ? new Date(product.created_at) : now,
          changeFrequency: "weekly",
          priority: 0.7,
        });
      }
    }
  } catch {
    // Keep the public sitemap available if the catalog database is temporarily unavailable.
  }

  return entries;
}
