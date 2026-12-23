import { adminDb } from "../lib/server-admin";
import { buildProductSitemapEntries } from "../lib/product-sitemap.cjs";
import publicationGate from "../lib/product-publication-gate.cjs";
const { hasApprovedAdvertiserProgram } = publicationGate;

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://veltora-global.vercel.app";
  const now = new Date();
  const staticRoutes = [
    ["", "daily", 1],
    ["/about", "monthly", 0.5],
    ["/contact", "monthly", 0.4],
    ["/partners", "monthly", 0.7],
    ["/policies", "monthly", 0.5],
    ["/privacy", "yearly", 0.3],
    ["/terms", "yearly", 0.3],
    ["/guides", "monthly", 0.7],
    ["/guides/product-research", "monthly", 0.7],
    ["/guides/compare-sellers", "monthly", 0.7],
    ["/guides/shop-safely", "monthly", 0.7],
    ["/guides/windows-software-checklist", "monthly", 0.7],
  ];
  const entries = staticRoutes.map(([path, changeFrequency, priority]) => ({
    url: base + path,
    lastModified: now,
    changeFrequency,
    priority,
  }));

  try {
    const db = adminDb();
    const { data: products, error: productError } = await db
      .from("products")
      .select("id,created_at,affiliate_url,link_verified_at,is_published,partner_name,affiliate_network")
      .eq("is_published", true)
      .not("link_verified_at", "is", null)
      .limit(5000);
    if (productError || !products?.length) return entries;

    const [{ data: approvedPartners, error: partnerError }, { data: networkAccounts, error: networkError }] = await Promise.all([
      db.from("affiliate_partners").select("name,source_type,network_account_id,active,program_status").eq("active", true).eq("program_status", "approved"),
      db.from("affiliate_network_accounts").select("id,network_key,status,enabled")
    ]);
    if (partnerError || networkError) return entries;
    const eligibleProducts = products.filter(product =>
      /^https:\/\//i.test(product.affiliate_url || "") &&
      hasApprovedAdvertiserProgram(approvedPartners, product, networkAccounts)
    );
    if (!eligibleProducts.length) return entries;

    const { data: markets, error: marketError } = await db
      .from("product_market_availability")
      .select("product_id,country_code,availability_status,currency,merchant_destination_url,evidence_url,evidence_type,verified_at,expires_at,checkout_url,checkout_embed_enabled")
      .in("product_id", eligibleProducts.map(product => product.id))
      .eq("availability_status", "available")
      .limit(10000);
    if (!marketError) {
      entries.push(...buildProductSitemapEntries({
        products: eligibleProducts,
        markets: markets || [],
        baseUrl: base,
        now: now.getTime(),
      }));
    }
  } catch {
    // Keep the public static sitemap available if the catalog database is temporarily unavailable.
  }

  return entries;
}
