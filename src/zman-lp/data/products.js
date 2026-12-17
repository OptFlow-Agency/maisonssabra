import { optimizeMedia } from "../../lib/media";
import { showcaseFromProduct } from "../../lib/product-showcase";
/**
 * Catalogue Z'man — source unique : le CRM (collection « zman », produits actifs, triés par ordre).
 * Plus aucune donnée produit en dur : nom, prix, galerie, textes, avantages et fiche technique viennent de la base.
 * Champs absents côté CRM → valeur vide, et l'interface masque la ligne correspondante.
 */
import { crmReady, crmUrl } from "../../lib/crm";
import { benefitIcon } from "../../data/icons";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const extra = (row, re) => (row.details?.extra || []).find((e) => re.test(e.label))?.value ?? null;

function image(im, name) {
  const src = im.sizes?.[800] || im.url;
  const w = im.sizes?.[800] ? 800 : im.width || 1000;
  const h = im.width && im.height ? Math.round((w * im.height) / im.width) : w;
  return { src, thumb: im.sizes?.[480] || src, w, h, alt: im.alt || name };
}

function toModel(row) {
  const id = row.slug.replace(/^zman-/, "");
  const collection = row.collection || "zman";
  const d = row.details || {};
  const dim = d.dimensions;
  const images = (row.images || []).map((im) => image(im, row.name));
  const first = row.images?.[0];
  return {
    id,
    craftsmanship: row.craftsmanship ?? null,
    collection,
    slug: row.slug,
    brand: "Maison Sabra",
    url: "https://maisonsabra.ma/produit/" + row.slug,
    wooProductId: row.slug,
    sku: row.sku,
    name: row.name,
    colorLabel: extra(row, /couleur|color/i) || (id.length > 14 ? row.name.split(" ").slice(0, 3).join(" ") : cap(id)),
    formLabel: row.name.replace(/^[^–-]*[–-]\s*/, "") || row.name,
    tagline: row.short_description || "",
    blurb: row.short_description || "",
    officialDescription: row.description || row.short_description || "",
    // Description complète du CMS : carte « Description » de la fiche.
    description: row.description || "",
    showcase: showcaseFromProduct(row),
    // icon : SVG Lucide choisi dans le CRM (champ « icon »), coche par défaut — même jeu que la fiche produit.
    benefits: (row.benefits || []).map((b) => ({ title: b.title, description: b.description, icon: benefitIcon(b.icon) })),
    materials: d.materials || null,
    color: extra(row, /couleur|color/i),
    dimensions: dim && (dim.width || dim.height || dim.depth) ? `L ${dim.width ?? "?"} × H ${dim.height ?? "?"} × P ${dim.depth ?? "?"} cm` : null,
    extra: (d.extra || []).filter((e) => e.label && e.value).map((e) => ({ label: e.label, value: e.value })),
    strapDrop: dim?.strap_drop ? dim.strap_drop + " cm" : null,
    weight: d.weight_g ? "≈ " + d.weight_g + " g" : null,
    care: d.care || null,
    thumb: first?.sizes?.[480] || first?.url || row.image,
    images,
    price: Number(row.price),
    referencePrice: row.was_price != null ? Number(row.was_price) : null,
    stock: row.stock_left,
    stockStatus: row.stock_status,
    promoEnd: row.promotion?.ends_at,
    isNew: !!row.is_new,
  };
}

async function fetchRows(url) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(25000) });
      if (res.ok) return await res.json();
      const body = (await res.text().catch(() => "")).slice(0, 300);
      last = new Error("Catalogue Z'man : le CRM a répondu " + res.status + " sur " + url + (body ? " — " + body : ""));
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
  throw last;
}

// The storefront catalog has already passed through optimizeMedia.
export function collectionModels(rows, collection) {
  return rows
    .filter(row => row.collection === collection || row.collections?.includes(collection))
    .map(row => ({ ...row, images: (row.images || []).filter(image => image?.url) }))
    .filter(row => row.images.length)
    .map(toModel);
}

async function fromDb(collection) {
  if (!crmReady) throw new Error("Catalogue : PUBLIC_CRM_URL et PUBLIC_CRM_TENANT sont requis (aucune donnée produit locale).");
  const rows = await fetchRows(crmUrl("/products?collection=" + collection));
  const out = collectionModels(optimizeMedia(rows), collection);
  if (!out.length) throw new Error("Catalogue : aucun produit actif avec photo dans la collection « " + collection + " ».");
  return out;
}

// The tagged page and CRM response provide caching across requests.
export function loadCollection(collection) {
  return typeof window !== "undefined" ? Promise.resolve([]) : fromDb(collection);
}
