import { optimizeMedia } from "./media";

// Typed client for the Maison Sabra CMS store API (made-design-crm: src/endpoints/store).
// Runs on the server (pages) and in the browser (cart, product page, checkout). Only public, read-mostly endpoints
// are used: no credentials exist on the storefront. The CMS stays authoritative for prices, stock and discounts.

// PUBLIC_CMS_* and PUBLIC_CRM_* name the same backend (lib/crm.ts): either pair works.
const BASE = ((import.meta.env.PUBLIC_CMS_URL as string | undefined) || (import.meta.env.PUBLIC_CRM_URL as string | undefined))?.replace(/\/$/, "");
const TENANT = (import.meta.env.PUBLIC_CMS_TENANT as string | undefined) || (import.meta.env.PUBLIC_CRM_TENANT as string | undefined) || "maisonsabra";

export const cmsEnabled = !!BASE;
const endpoint = (path: string) => `${BASE}/api/store/${TENANT}/${path}`;

/* ---------- Wire types (mirrors endpoints/store/serialize.ts and index.ts) ---------- */
export type CmsMedia = { url: string; alt: string; width: number | null; height: number | null; sizes: { 480?: string; 800?: string } };

export type CmsShowcase = {
  heading: string; introduction: string | null;
  items: (CmsMedia & { kind: 'image' | 'video'; caption: string | null; poster: string | null })[];
};

export type CmsCraftsmanship = {
  title: string | null; story: string[]; image: CmsMedia | null;
  brand_story: { slug: string; title: string } | null;
};

export type CmsVariant = {
  name: string; sku: string | null; price: number; was_price: number | null; color: string | null; image: CmsMedia | null;
  stock_status: StockStatus; purchasable: boolean; stock_left: number | null;
};
export type StockStatus = "untracked" | "in_stock" | "low_stock" | "out_of_stock";

export type CmsProduct = {
  slug: string; name: string; price: number; was_price: number | null;
  image: string | null; image2: string | null; image_sizes: CmsMedia["sizes"]; image2_sizes: CmsMedia["sizes"];
  alt: string; description: string; is_new: boolean; collection: string | null; collections: string[]; sort_order: number;
  short_description: string | null;
  craftsmanship?: CmsCraftsmanship | null;
  showcase?: CmsShowcase | null;
  images: (CmsMedia & { kind: string })[];
  benefits: { icon: string; title: string; description: string | null }[];
  promotion: { label: string | null; ends_at: string | null } | null;
  stock_status: StockStatus; purchasable: boolean; stock_left: number | null;
  variants: CmsVariant[];
  featured: boolean; related: string[];
  /** Proposed, optional: structured specifications (« Largeur », « Matière »…). Absent until the CMS ships them. */
  specs?: { label: string; value: string }[] | null;
  /** Proposed, optional: care instructions. */
  care?: string | null;
};

export type CmsOffer = {
  id: string; title: string; type: "bundle" | "upsell"; quantity: number; percent: number;
  /** Null for an undiscounted card (e.g. « 1 sac »): nothing to send with the order. */
  code: string | null; second_item_only: boolean;
  /** Card copy written in the CMS, with placeholders ({prix}, {pourcentage}…). Null: the standard wording. */
  subtitle?: string | null; advantage?: string | null;
  min_subtotal: number | null; badge: string | null; default_selected: boolean; duration_seconds: number | null;
  /** Eligible product slugs. Empty: every product. */
  products: string[]; ends_at: string | null;
};

/** A promo code the CMS advertises on product pages (showOnProduct). Empty `products`: every product. */
export type CmsPromo = { code: string; percent: number; second_item_only: boolean; min_subtotal: number | null; ends_at: string | null; products: string[] };

export type CmsSettings = {
  store_name: string; tagline: string | null; announcement: string | null;
  contact: { phone: string | null; whatsapp: string | null; email: string | null; instagram: string | null };
  shipping: { default_cost: number; free_from: number | null; delay: string | null; zones?: { name: string; cities: string[]; cost: number; free_above: number | null }[] };
  trust: { title: string; text: string | null; link_label: string | null; link_url: string | null }[];
  payment_methods: { key: string; label: string; description: string | null }[];
  returns: { window_days: number | null; summary: string | null };
  low_stock_threshold: number;
  policies: { delivery: string | null; returns: string | null };
};

export type CmsReview = { author: string; title: string | null; text: string; rating: number | null; photo: CmsMedia | null; audio?: string | null; verified: boolean; source: string; reply: string | null; date: string };
export type CmsReviews = { count: number; average: number | null; reviews: CmsReview[] };

export type CmsCollection = { slug: string; name: string; description: string; image: CmsMedia | null; hero_image: CmsMedia | null; featured: boolean; seasonal: boolean; season_label: string | null; featured_products: string[] };

export type CmsSection = {
  id: string; placement: string; type: string; kicker: string | null; heading: string | null; body: string | null;
  image: CmsMedia | null; image_mobile: CmsMedia | null; cta: { label: string; href: string } | null; products: string[]; collection: string | null;
  story?: string | null;
};

/** Brand stories (kind "craftsmanship" is only returned once the CMS marks its claims as verified). */
export type CmsStory = {
  slug: string; title: string; kind: string; kicker: string | null; excerpt: string | null; body: string[];
  cover: CmsMedia | null; images: (CmsMedia & { caption: string | null })[]; products: string[]; published_at: string | null;
};

export type PromoVerdict = { percent: number; discount: number };
export type OrderResult = { order_number: number; total: number; discount: number };

/** Error codes the CMS returns as `{ error }` (see StoreError in endpoints/store/helpers.ts). */
export class CmsError extends Error {
  constructor(public code: string, public status: number) { super(code); }
}

/* ---------- Transport ---------- */
async function request<T>(path: string, init?: RequestInit & { timeout?: number }): Promise<T> {
  if (!BASE) throw new CmsError("cms_disabled", 0);
  const res = await fetch(endpoint(path), { ...init, signal: AbortSignal.timeout(init?.timeout ?? 4000) });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new CmsError((body as { error?: string } | null)?.error ?? "server_error", res.status);
  return optimizeMedia(body) as T;
}

/** Short in-memory memo: collapses the several identical reads one page render (or one browser page) makes. */
type Entry = { at: number; value: Promise<unknown>; ok: boolean; refreshing: boolean };
const memo = new Map<string, Entry>();
const STALE = 5 * 60_000; // server only: how long an expired copy may still answer while a fresh one loads
const load = (key: string, fn: () => Promise<unknown>): Entry => {
  const e: Entry = { at: Date.now(), value: Promise.resolve(), ok: false, refreshing: false };
  e.value = fn().then((v) => { e.ok = true; return v; }, (err) => { if (memo.get(key) === e) memo.delete(key); throw err; });
  return e;
};
const cached = <T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> => {
  const hit = memo.get(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < ttl) return hit.value as Promise<T>;
  // Server: an expired but recent copy answers now (stale-while-revalidate), so a page render never waits on the CMS
  // once it has read it; the refresh runs behind it and only replaces it when it succeeds.
  if (!browser && hit?.ok && age < STALE) {
    if (!hit.refreshing) {
      hit.refreshing = true;
      const next = load(key, fn);
      next.value.then(() => memo.set(key, next), () => { hit.refreshing = false; });
    }
    return hit.value as Promise<T>;
  }
  const e = load(key, fn);
  memo.set(key, e);
  return e.value as Promise<T>;
};

/** Forget cached reads (after a purchase attempt failed on stale data). */
export const invalidateCms = () => memo.clear();

const browser = typeof window !== "undefined";
// Display data may be a little stale (the CDN holds it ~60 s anyway); the browser re-reads sooner so the cart notices an offer going off.
const TTL = browser ? 20_000 : 10_000;

// Only share concurrent reads. A completed process-local copy could survive a CDN purge.
const pendingProducts = new Map<string, Promise<CmsProduct[]>>();
export function fetchProducts(q = "") {
  const pending = pendingProducts.get(q);
  if (pending) return pending;
  const result = request<CmsProduct[]>(`products${q}`).finally(() => pendingProducts.delete(q));
  pendingProducts.set(q, result);
  return result;
}
export const fetchSettings = () => cached("settings", TTL, () => request<CmsSettings | null>("settings"));
export const fetchOffers = () => cached("offers", TTL, () => request<CmsOffer[]>("offers"));
export const fetchPromos = () => cached("promos", TTL, () => request<CmsPromo[]>("promos"));
export const fetchCollections = () => cached("collections", TTL, () => request<CmsCollection[]>("collections"));
export const fetchContent = (placement: string) => cached(`content${placement}`, TTL, () => request<CmsSection[]>(`content?placement=${encodeURIComponent(placement)}`));
export const fetchStories = (kind: string) => cached(`stories${kind}`, TTL, () => request<CmsStory[]>(`stories?kind=${encodeURIComponent(kind)}`));
/** Product-page FAQ (CMS « FAQ »): active questions in order, for one collection. Answers are paragraphs of plain text. */
export type CmsFaq = { question: string; answer: string[] };
export const fetchFaqs = (collection: string) => cached(`faqs${collection}`, TTL, () => request<CmsFaq[]>(`faqs?collection=${encodeURIComponent(collection)}`));
export const fetchReviews = (product?: string) => cached(`reviews${product ?? ""}`, TTL, () => request<CmsReviews>(`reviews${product ? `?product=${encodeURIComponent(product)}` : ""}`));

export type CartItem = { slug: string; qty: number; variant?: string };
const post = <T>(path: string, body: unknown) => request<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), timeout: 10_000 });

/** What the CMS says this code is worth for these items. null: not valid for them. Throws when unreachable. */
export const checkPromo = (code: string, items: CartItem[]) => post<PromoVerdict | null>("promo", { code, items });
export const placeOrder = (body: object) => post<OrderResult>("orders", body);

/* ---------- Testimonials (store-level customer quotes, CRM collection "testimonials") ---------- */
export type CmsTestimonial = { author: string; role: string | null; address?: string | null; quote: string; rating: number | null; photo: CmsMedia | null; link: string | null; featured: boolean; date?: string | null };

// Reads the same CRM as lib/crm.ts (PUBLIC_CRM_*), or the CMS variables above when those are set instead.
const T_BASE = (BASE ?? (import.meta.env.PUBLIC_CRM_URL as string | undefined))?.replace(/\/$/, "");
const T_TENANT = (import.meta.env.PUBLIC_CMS_TENANT as string | undefined) || (import.meta.env.PUBLIC_CRM_TENANT as string | undefined) || "maisonsabra";
export const testimonialsEnabled = !!T_BASE;
export const fetchTestimonials = () => cached("testimonials", TTL, async () => {
  if (!T_BASE) throw new CmsError("cms_disabled", 0);
  const res = await fetch(`${T_BASE}/api/store/${T_TENANT}/testimonials`, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new CmsError("server_error", res.status);
  return (await res.json()) as CmsTestimonial[];
});
