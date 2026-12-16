/**
 * Commandes → le CRM de Maison Sabra (Payload), même base que la boutique.
 * `POST /orders` recalcule les prix côté serveur à partir du catalogue (par `slug`), valide le code promo,
 * crée la commande (statut « new ») et renvoie { order_number }. Les prix envoyés par le navigateur
 * ne sont donc jamais pris en compte.
 */
import { crmReady, crmPost, crmErrorCode } from "../../lib/crm";

export { crmReady };

/** id produit de la page (« rouge ») → slug du catalogue (« zman-rouge »). */
export const slugOf = (id) => (globalThis.ZMAN_SLUGS && globalThis.ZMAN_SLUGS[id]) || "zman-" + id; // ZMAN_SLUGS : id de modèle → slug (rempli par app.js)

/** [ "rouge", "rouge", "vert" ] → [{ slug: "zman-rouge", qty: 1 }, …] — un élément par sac, l'ordre est conservé. */
export function toItems(ids) {
  return ids.map(function (id) { return { slug: slugOf(id), qty: 1 }; });
}

/** Source d'attribution : page, référent et paramètres UTM / fbclid de l'URL. */
function attribution() {
  var q = new URLSearchParams(location.search);
  return {
    landingPage: location.pathname,
    referrer: document.referrer || undefined,
    utmSource: q.get("utm_source") || undefined,
    utmMedium: q.get("utm_medium") || undefined,
    utmCampaign: q.get("utm_campaign") || undefined,
    fbclid: q.get("fbclid") || undefined,
  };
}

/**
 * Enregistre la commande. `customer` = { firstName, lastName, phone, address, city }, `ids` = un id produit par sac.
 * Renvoie { orderNumber }. Erreur `invalid_promo` : e.code === "invalid_promo".
 */
export async function placeOrder(customer, ids, promo, signal) {
  var res = await crmPost("/orders", Object.assign({
    firstName: customer.firstName,
    lastName: customer.lastName,
    phone: customer.phone,
    address: customer.address,
    city: customer.city,
    notes: customer.notes || undefined,
    items: toItems(ids),
    source: "landing-page",
    attribution: attribution(),
  }, promo ? { promo: promo } : {}), signal);
  if (!res.ok) {
    var code = await crmErrorCode(res);
    var e = new Error(code || String(res.status));
    e.status = res.status;
    if (code) e.code = code;
    throw e;
  }
  var r = await res.json();
  return { orderNumber: r && r.order_number != null ? String(r.order_number) : "" };
}

/**
 * Interroge le CRM pour un code promo (même règle que la boutique et le panier).
 * Renvoie { percent, discount } si le code est actif ET valable pour ces sacs, sinon null.
 * `discount` = montant de la réduction (MAD) calculé par le serveur pour exactement ces articles.
 */
export async function checkPromo(code, ids, signal) {
  var res = await crmPost("/promo", { code: code, items: toItems(ids) }, signal);
  if (!res.ok) { var e = new Error(String(res.status)); e.status = res.status; throw e; }
  var r = await res.json();
  return r && r.percent > 0 ? { percent: Number(r.percent), discount: Number(r.discount) || 0 } : null;
}

// Preserve independent results and support deployments still serving the single-code API.
export async function checkPromos(offers, signal) {
  const single = ({ code, ids }) => checkPromo(code, ids, signal).catch(() => "err");
  if (offers.length < 2) return Promise.all(offers.map(single));
  if (offers.length > 8) {
    const results = [];
    for (let i = 0; i < offers.length; i += 8) {
      results.push(...await checkPromos(offers.slice(i, i + 8), signal));
    }
    return results;
  }
  const checks = offers.map(({ code, ids }) => ({ code, items: toItems(ids) }));
  const response = await crmPost("/promo", { checks }, signal);
  if (response.status === 400 && await crmErrorCode(response) === "invalid_items") return Promise.all(offers.map(single));
  if (!response.ok) throw new Error(String(response.status));
  const results = await response.json();
  if (!Array.isArray(results) || results.length !== offers.length) throw new Error("Invalid promo response");
  return results.map(result => result?.error ? "err" : result);
}
