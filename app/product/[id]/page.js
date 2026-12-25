import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { adminDb } from "../../../lib/server-admin";
import ProductAnalytics from "../../../components/ProductAnalytics";
import marketAvailability from "../../../lib/market-availability.cjs";
import publicationGate from "../../../lib/product-publication-gate.cjs";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://veltora-global.vercel.app";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const { normalizeCountryCode, isCurrentAvailableMarket, countryName } = marketAvailability;
const { hasApprovedAdvertiserProgram, resolveVerifiedLinkTimestamp } = publicationGate;

function formatPrice(price, currency) {
  const amount = Number(price);
  if (price == null || !Number.isFinite(amount) || !/^[A-Z]{3}$/.test(String(currency || ""))) return "";
  try { return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount); } catch { return ""; }
}

async function getMarketProduct(id, countryCode) {
  if (!uuidPattern.test(String(id || "")) || !normalizeCountryCode(countryCode)) return null;
  try {
    const db = adminDb();
    const { data: market, error: marketError } = await db
      .from("product_market_availability")
      .select("product_id,country_code,availability_status,local_price,currency,merchant_destination_url,checkout_url,checkout_embed_enabled,delivery_note,evidence_url,evidence_type,verified_at,expires_at")
      .eq("product_id", id)
      .eq("country_code", countryCode)
      .eq("availability_status", "available")
      .maybeSingle();
    if (marketError || !isCurrentAvailableMarket(market)) return null;

    const { data: product, error } = await db
      .from("products")
      .select("id,title,description,category,image_url,partner_name,affiliate_network,is_published,affiliate_url,link_verified_at,supplier_price,currency")
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle();
    if (error || !product) return null;

    const [{ data: approvedPartners, error: partnerError }, { data: networkAccounts, error: networkError }] = await Promise.all([
      db.from("affiliate_partners").select("name,source_type,network_account_id,active,program_status").eq("active", true).eq("program_status", "approved"),
      db.from("affiliate_network_accounts").select("id,network_key,status,enabled")
    ]);
    if (partnerError || networkError || !hasApprovedAdvertiserProgram(approvedPartners, product, networkAccounts)) return null;

    const verifiedLinkAt = resolveVerifiedLinkTimestamp(product, product.affiliate_url);
    let trackingDestination;
    let merchantDestination;
    try {
      trackingDestination = new URL(String(product.affiliate_url || "").trim());
      merchantDestination = new URL(String(market.merchant_destination_url || "").trim());
    } catch {
      return null;
    }
    if (trackingDestination.protocol !== "https:" ||
        !verifiedLinkAt ||
        trackingDestination.href === merchantDestination.href) return null;

    return {
      ...product,
      checkout_url: market.checkout_url,
      checkout_embed_enabled: market.checkout_embed_enabled === true,
      market
    };
  } catch {
    return null;
  }
}

async function requestedMarket(searchParams) {
  const query = await searchParams;
  const fromQuery = normalizeCountryCode(query?.market);
  if (fromQuery) return fromQuery;
  const headerStore = await headers();
  return normalizeCountryCode(headerStore.get("x-vercel-ip-country"));
}

export async function generateMetadata({ params, searchParams }) {
  const { id } = await params;
  const marketCode = await requestedMarket(searchParams);
  const product = marketCode ? await getMarketProduct(id, marketCode) : null;
  if (!product) return { title: "Product unavailable in this market | Veltora Global", robots: { index: false, follow: false } };
  const description = String(product.description || ("Explore " + product.title + " from " + (product.partner_name || "an independent seller") + " on Veltora Global. Review seller terms before purchasing in " + countryName(marketCode) + ".")).slice(0, 155);
  const image = /^https:\/\//i.test(product.image_url || "") ? product.image_url : undefined;
  return {
    title: product.title + " | " + countryName(marketCode),
    description,
    alternates: { canonical: "/product/" + product.id + "?market=" + marketCode },
    openGraph: { type: "website", title: product.title, description, url: siteUrl + "/product/" + product.id + "?market=" + marketCode, images: image ? [{ url: image, alt: product.title }] : [] },
    twitter: { card: image ? "summary_large_image" : "summary", title: product.title, description, images: image ? [image] : [] },
    robots: { index: true, follow: true }
  };
}

export default async function ProductDetailPage({ params, searchParams }) {
  const { id } = await params;
  const marketCode = await requestedMarket(searchParams);
  const product = marketCode ? await getMarketProduct(id, marketCode) : null;
  if (!product) notFound();
  const embedded = product.checkout_embed_enabled === true && /^https:\/\//i.test(product.checkout_url || "");
  const hasVerifiedLocalPrice = product.market.local_price != null && Number.isFinite(Number(product.market.local_price));
  const price = hasVerifiedLocalPrice
    ? formatPrice(product.market.local_price, product.market.currency)
    : formatPrice(product.supplier_price, product.currency);
  const productUrl = siteUrl + "/product/" + product.id + "?market=" + marketCode;
  const productStructuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: String(product.description || ("Explore " + product.title + " on Veltora Global. Review the seller listing for full specifications.")),
    image: /^https:\/\//i.test(product.image_url || "") ? [product.image_url] : undefined,
    category: product.category || undefined,
    sku: product.id,
    url: productUrl,
    offers: hasVerifiedLocalPrice ? {
      "@type": "Offer",
      url: productUrl,
      price: Number(product.market.local_price),
      priceCurrency: product.market.currency,
      availability: "https://schema.org/InStock",
      seller: { "@type": "Organization", name: product.partner_name || "Partner seller" }
    } : undefined
  };
  const breadcrumbStructuredData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
      { "@type": "ListItem", position: 2, name: product.category || "Products", item: siteUrl + "/?market=" + marketCode + "#catalog" },
      { "@type": "ListItem", position: 3, name: product.title, item: productUrl }
    ]
  };
  const safeJson = value => JSON.stringify(value).replace(/</g, "\\u003c");
  return (
    <main className="min-h-screen bg-[#f6f8fc] text-slate-900">
      <ProductAnalytics product={product} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(productStructuredData) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(breadcrumbStructuredData) }} />
      <div className="border-b border-slate-200 bg-white">
        <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <a href="/" aria-label="Veltora Global home" className="flex items-center gap-2 text-xl font-black tracking-tight text-[#10244a]">VELTORA<span className="text-blue-600">.</span><span className="text-[10px] font-bold tracking-[.2em] text-slate-400">GLOBAL</span></a>
          <a href={"/?market=" + marketCode + "#catalog"} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-700"><span aria-hidden="true">←</span> Back to {countryName(marketCode)} products</a>
        </header>
      </div>
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-6 lg:px-8 lg:pt-9">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
          <a href={"/?market=" + marketCode} className="hover:text-blue-700">Home</a><span>/</span><a href={"/?market=" + marketCode + "#catalog"} className="hover:text-blue-700">{product.category || "Products"}</a><span>/</span><span className="max-w-[55vw] truncate text-slate-600">{product.title}</span>
        </nav>
        <article className="grid items-start gap-7 lg:grid-cols-[1.02fr_.98fr] lg:gap-10">
          <section aria-label="Product image" className="overflow-hidden rounded-[1.8rem] border border-slate-200 bg-white p-3 shadow-[0_12px_40px_rgba(15,23,42,.055)] sm:p-5">
            <div className="relative grid min-h-[320px] place-items-center overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-slate-50 via-white to-blue-50/70 sm:min-h-[480px]">
              {product.image_url && /^https:\/\//i.test(product.image_url) ? (
                <img src={product.image_url} alt={product.title} className="max-h-[560px] w-full object-contain p-4 sm:p-8" />
              ) : (
                <div className="grid aspect-square w-full place-items-center text-sm text-slate-400">Product image not provided by seller</div>
              )}
              <span className="absolute left-4 top-4 rounded-full border border-white/90 bg-white/90 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-700 shadow-sm">Seller offer checked</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Shopping market</p><p className="mt-1 text-sm font-extrabold text-slate-800">{countryName(marketCode)}</p></div>
              <div className="rounded-2xl bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Seller</p><p className="mt-1 truncate text-sm font-extrabold text-slate-800">{product.partner_name || "Partner seller"}</p></div>
            </div>
          </section>
          <section className="rounded-[1.8rem] border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,.055)] sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-700">{product.category || "Product discovery"}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"/> Country service area checked</span>
            </div>
            <h1 className="mt-5 text-3xl font-black leading-[1.1] tracking-[-.04em] text-[#101d36] sm:text-4xl">{product.title}</h1>
            <p className="mt-3 text-sm text-slate-500">Listed by <span className="font-bold text-slate-700">{product.partner_name || "an independent partner seller"}</span></p>
            <div className="mt-6 rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-5">
              <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-emerald-800">{product.market.evidence_type === "network_api" ? "Seller-feed country eligibility confirmed for" : "Seller availability evidence checked for"}{" "}{countryName(marketCode)}</p>
              {price ? <><p className="mt-2 text-3xl font-black tracking-tight text-emerald-950">{price}</p><p className="mt-2 text-xs leading-5 text-emerald-800">{hasVerifiedLocalPrice ? "Verified market price in the seller feed. The seller may update its offer." : "Latest seller-feed listing price. Final price, currency and taxes are confirmed by the seller."}</p></> : <p className="mt-2 text-sm font-bold text-emerald-950">Check the latest price with the seller</p>}
              {product.market.delivery_note && <p className="mt-3 border-t border-emerald-100 pt-3 text-xs leading-5 text-emerald-800">{product.market.delivery_note}</p>}
            </div>
            <div className="mt-7">
              <h2 className="text-sm font-extrabold text-slate-900">Product overview</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{product.description || "The seller has not supplied a full description yet. Follow the seller link to review the latest specifications, included items and product terms before purchasing."}</p>
            </div>
            <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h2 className="text-sm font-extrabold text-slate-900">Before you buy</h2>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600">
                <li className="flex gap-2"><span className="font-black text-emerald-600">✓</span> Seller service-area evidence is checked for {countryName(marketCode)}; stock and delivery must be confirmed with the seller.</li>
                <li className="flex gap-2"><span className="font-black text-emerald-600">✓</span> Review the seller's latest specifications, price and delivery terms.</li>
                <li className="flex gap-2"><span className="font-black text-emerald-600">✓</span> Payment, shipping, returns and support are handled by the seller.</li>
              </ul>
            </div>
            <div className="mt-6">
              {embedded ? (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <p className="bg-slate-50 px-4 py-3 text-xs font-bold">Seller checkout</p>
                  <iframe title={product.title + " seller checkout"} src={product.checkout_url} className="min-h-[620px] w-full bg-white" sandbox="allow-forms allow-scripts allow-same-origin allow-popups" allow="payment *" referrerPolicy="strict-origin-when-cross-origin" />
                </div>
              ) : (
                <a href={"/go/" + product.id + "?market=" + marketCode} target="_blank" rel="sponsored nofollow noopener" className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#10244a] px-5 py-4 text-sm font-extrabold text-white shadow-lg shadow-blue-950/10 transition hover:-translate-y-0.5 hover:bg-[#2457e6]">Continue to seller <span aria-hidden="true">↗</span></a>
              )}
              <p className="mt-3 text-center text-[10px] leading-5 text-slate-400">Veltora Global may earn a commission from qualifying purchases, at no extra cost to you.</p>
            </div>
          </section>
        </article>
        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-lg text-blue-600">◎</p><h2 className="mt-3 text-sm font-extrabold">Market-aware offers</h2><p className="mt-1 text-xs leading-5 text-slate-500">Availability information is checked for the country selected above.</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-lg text-emerald-600">✓</p><h2 className="mt-3 text-sm font-extrabold">Seller-managed purchase</h2><p className="mt-1 text-xs leading-5 text-slate-500">The partner seller handles payment, delivery, returns and customer care.</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-lg text-indigo-600">↗</p><h2 className="mt-3 text-sm font-extrabold">Transparent affiliate links</h2><p className="mt-1 text-xs leading-5 text-slate-500">A qualifying purchase may earn Veltora a commission without changing your price.</p></div>
        </section>
        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-400"><a href="/policies" className="underline hover:text-slate-700">Affiliate disclosure & policies</a><a href={"/?market=" + marketCode + "#catalog"} className="font-bold text-blue-700 hover:text-blue-900">Explore more products →</a></footer>
      </div>
    </main>
  );
}
