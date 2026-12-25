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

async function getPublishedProduct(id) {
  if (!uuidPattern.test(String(id || ""))) return null;
  try {
    const { data, error } = await adminDb().from("products")
      .select("id,title,description,category,image_url,partner_name,affiliate_network,is_published,supplier_price,currency")
      .eq("id", id).eq("is_published", true).maybeSingle();
    return error ? null : data;
  } catch { return null; }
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
  const product = (marketCode ? await getMarketProduct(id, marketCode) : null) || await getPublishedProduct(id);
  if (!product) return { title: "Product unavailable | Veltora Global", robots: { index: false, follow: false } };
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
  const verifiedOffer = marketCode ? await getMarketProduct(id, marketCode) : null;
  const product = verifiedOffer || await getPublishedProduct(id);
  if (!product) notFound();
  const embedded = Boolean(verifiedOffer && product.checkout_embed_enabled === true && /^https:\/\//i.test(product.checkout_url || ""));
  const hasVerifiedLocalPrice = Boolean(verifiedOffer && product.market?.local_price != null && Number.isFinite(Number(product.market.local_price)));
  const price = hasVerifiedLocalPrice ? formatPrice(product.market.local_price, product.market.currency) : "";
  return (
    <main className="min-h-screen bg-[#fafaf9] text-slate-900">
      {verifiedOffer && <ProductAnalytics product={product} />}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <a href="/" className="text-lg font-black tracking-tight">VELTORA<span className="text-blue-600">.</span><span className="ml-1 text-[10px] tracking-widest text-slate-400">GLOBAL</span></a>
          <a href={marketCode ? "/?market=" + marketCode : "/"} className="text-sm font-semibold text-slate-600 hover:text-blue-700">Back to {marketCode ? countryName(marketCode) + " discovery" : "product discovery"}</a>
        </div>
      </header>
      <article className="mx-auto grid max-w-5xl gap-8 px-5 py-10 md:grid-cols-2 md:py-16">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
          {product.image_url && /^https:\/\//i.test(product.image_url) ? (
            <img src={product.image_url} alt={product.title} className="aspect-square w-full object-contain bg-white" />
          ) : (
            <div className="grid aspect-square place-items-center bg-slate-100 text-sm text-slate-500">Product image not provided</div>
          )}
        </div>
        <div className="flex flex-col justify-center">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">{product.category || "Product discovery"}</p>
          <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">{product.title}</h1>
          <p className="mt-3 text-sm text-slate-500">Offered by {product.partner_name || "an independent partner seller"}</p>
          <div className={verifiedOffer ? "mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3" : "mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3"}>
            <p className={verifiedOffer ? "text-xs font-bold text-emerald-900" : "text-xs font-bold text-amber-950"}>{verifiedOffer ? (product.market.evidence_type === "network_api" ? "Seller-feed country eligibility confirmed for " : "Seller availability evidence checked for ") + countryName(marketCode) : "Product details available · offer not verified for this market"}</p>
            {price && <><p className="mt-1 text-lg font-black text-emerald-950">{price}</p><p className="mt-1 text-xs leading-5 text-emerald-800">Verified market price in the seller feed.</p></>}
            {verifiedOffer && product.market.delivery_note && <p className="mt-1 text-xs leading-5 text-emerald-800">{product.market.delivery_note}</p>}
            {!verifiedOffer && <p className="mt-1 text-xs leading-5 text-amber-900">Product information is available. Purchase links appear only after seller and country availability checks pass.</p>}
          </div>
          <section className="mt-7 min-w-0 overflow-visible" aria-labelledby="product-description-heading"><h2 id="product-description-heading" className="text-xl font-bold tracking-tight text-slate-900">Full product description</h2><div className="mt-4 max-w-none whitespace-pre-wrap break-words text-[15px] leading-8 text-slate-700 [overflow-wrap:anywhere]">{product.description || "The seller has not provided a written product description. Review the seller’s listing for complete specifications and current details."}</div></section>
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs leading-6 text-slate-500">Final price, payment, delivery, returns and customer support are determined by the seller. Veltora Global may earn a commission from qualifying purchases through affiliate links.</p>
            {verifiedOffer && embedded ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
                <p className="bg-slate-50 px-3 py-2 text-xs font-bold">Seller checkout</p>
                <iframe title={product.title + " seller checkout"} src={product.checkout_url} className="min-h-[620px] w-full bg-white" sandbox="allow-forms allow-scripts allow-same-origin allow-popups" allow="payment *" referrerPolicy="strict-origin-when-cross-origin" />
              </div>
            ) : verifiedOffer ? (
              <a href={"/go/" + product.id + "?market=" + marketCode} target="_blank" rel="sponsored nofollow noopener" className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-slate-950 px-5 py-4 text-sm font-bold text-white transition hover:bg-blue-700">Continue to seller in a new tab</a>
            ) : (
              <p className="mt-4 rounded-xl bg-slate-100 px-4 py-3 text-center text-sm font-semibold text-slate-500">Seller link unavailable until verification is complete</p>
            )}
          </div>
          <a href="/policies" className="mt-4 text-xs text-slate-500 underline">Affiliate disclosure & policies</a>
        </div>
      </article>
    </main>
  );
}
