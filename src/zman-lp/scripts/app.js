import { renderCraftsmanship } from "../../lib/product-craftsmanship";
import "../../scripts/review-audio";
import { crmUrl } from "../../lib/crm";
import { config as C } from "../data/config.js";
import * as L from "../lib/logic.js";
import { analytics as A } from "../lib/events.js";
import { crmReady, placeOrder, checkPromos } from "../lib/crm.js";
import { freeShip, shipFrag, noDot, esc, waHref } from "../lib/copy.js";
import { specsHtml, descHtml } from "../lib/details.js";
import { reviewStats, ratingHtml, slidesHtml } from "../lib/reviews.js";
import { defaultReviewTab, groupReviews, selectReviewTab } from "../../lib/review-tabs.js";
import { renderShowcase } from "../../lib/product-showcase";

(function () {
  if (!document.querySelector("#order-form") || !document.querySelector("#g-track")) return;
  const catalog = document.getElementById("catalog-models");
  const P = catalog ? JSON.parse(catalog.textContent) : JSON.parse(document.getElementById("zman-models").textContent);
  const BRAND = P[0] && P[0].collection === "bladi" ? "Bladi" : "Z’man";
  window.ZMAN_SLUGS = Object.fromEntries(P.map(m => [m.id, m.slug])); // id de modèle → slug du catalogue (lib/crm.js)
  // Offre « duo » pilotée par le CRM (Ventes → Offres) : sans offre active à 2 sacs, la section est masquée.
  // Sans CRM (dev local), la config reste la référence.
  var DUO_ELIGIBLE = null; // slugs éligibles, null = tous
  if (crmReady) {
    // Cartes du CRM (Ventes → Offres, type Bundle, dans leur ordre) : la page a deux emplacements, 1 sac et 2 sacs.
    // 1 sac : première offre sans réduction pour 1 article. 2 sacs : première offre avec réduction (2ᵉ sac ou lot de 2).
    var cms = JSON.parse((document.getElementById("crm-offers") || {}).textContent || "[]") || [];
    var cmsSingle = cms.filter(function (o) { return o.quantity === 1 && !(o.percent > 0); })[0];
    var cmsDuo = cms.filter(function (o) { return o.percent > 0 && o.code && (o.second_item_only || o.quantity >= 2); })[0];
    var fromCms = function (o, id, qty) {
      return { id: id, qty: qty, title: o.title, discountPercent: o.percent || 0, code: o.code || "", badge: o.badge || "", defaultSelected: !!o.default_selected, secondOnly: !!o.second_item_only, subtitle: o.subtitle || "", advantage: o.advantage || "", order: cms.indexOf(o) };
    };
    var single = cmsSingle ? fromCms(cmsSingle, "simple", 1) : C.offers.filter(function (o) { return o.id === "simple"; })[0];
    C.offers = [single, cmsDuo && fromCms(cmsDuo, "duo", 2)].filter(Boolean)
      .sort(function (a, b) { return (a.order == null ? -1 : a.order) - (b.order == null ? -1 : b.order); });
    if (cmsDuo && cmsDuo.products.length) DUO_ELIGIBLE = cmsDuo.products;
  }
  var duoEligible = function (m) { return !!m && (!DUO_ELIGIBLE || DUO_ELIGIBLE.indexOf(m.slug) !== -1); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var money = function (n) { return L.formatMAD(n, C.currency); };
  var byId = function (id) { return P.filter(function (p) { return p.id === id; })[0]; };

  // Price the requested model from the first render, including direct product links.
  const requestedModel = new URLSearchParams(location.search).get("model");
  const initialModelId = (byId(requestedModel) || byId($("#hero").dataset.model) || P[0]).id;
  var state = { modelId: initialModelId, offerId: "", bags: [initialModelId, null], slide: 0, checkoutStarted: false, submitting: false, clientOrderId: A.newId(), done: false };

  /* ---------- 0. Valeurs issues de la config ---------- */
  function applyStatic() {
    $("#demo-ribbon").hidden = crmReady;
  }

  /* ---------- 1. Sélection de modèle (source unique) ---------- */
  function setModel(id, opts) {
    opts = opts || {};
    var m = byId(id); if (!m) return;
    var changed = state.modelId !== id;
    state.modelId = id; state.slide = 0;
    state.bags[0] = id; renderHero(m); syncSwatches(); syncForm();

    if (changed && catalog && document.querySelector("#hero").dataset.model !== id) {
      const path = new URL(location.href);
      path.pathname = "/produit/" + m.slug;
      path.searchParams.delete("model");
      history.replaceState(null, "", path);
      document.querySelector("#hero").dataset.model = id;
      document.title = m.name + " | Maison Sabra";
    }
    if (changed) {
      // ViewContent n'est émis qu'UNE fois à l'arrivée (voir init) : changer de coloris ne gonfle pas ce compteur.
      A.track("SelectVariant", { content_ids: [String(m.wooProductId)], content_name: m.name, content_type: "product", value: m.price, currency: C.currency }, { custom: true });
    }
    if (opts.scroll) document.getElementById(opts.scroll).scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }
  function content(m, qty) { return { content_ids: [String(m.wooProductId)], content_name: m.name, content_type: "product", value: m.price * qty, currency: C.currency }; }

  /* ---------- 2. Hero : galerie + infos ---------- */
  function renderHero(m) {
    for (const product of P) {
      const swatch = document.getElementById("sw-" + product.id);
      if (swatch) swatch.parentElement.dataset.out = String(product.stockStatus === "out_of_stock");
    }
    const soldOut = m.stockStatus === "out_of_stock";
    $("#stock-note").textContent = soldOut ? "Épuisée" : m.stock > 0 && m.stock <= 5 ? "Plus que " + m.stock + " en " + m.colorLabel : "";
    // Le bouton WhatsApp flottant suit le modèle affiché (et propose d'être prévenue s'il est épuisé).
    const wa = $("[data-whatsapp-float]");
    if (wa) wa.href = waHref((soldOut ? "Prévenez-moi du retour de " : "Bonjour, j’ai une question sur ") + m.name + " · " + m.colorLabel);
    updateDispatch();
    loadReviews(m);
    $("#p-price").innerHTML = money(m.price);
    $$("[data-sticky-collection]").forEach(el => { el.textContent = m.collection === "bladi" ? "Bladi" : "Z’man"; });
    const stickyRef = $(".sticky-reference");
    if (stickyRef) { stickyRef.textContent = money(m.referencePrice); stickyRef.hidden = !(C.showReferencePrice && m.referencePrice > m.price); }
    var ref = $("#p-ref");
    if (C.showReferencePrice && m.referencePrice > m.price) { ref.hidden = false; ref.innerHTML = money(m.referencePrice); ref.setAttribute("aria-label", "Ancien prix " + m.referencePrice + " dirhams"); }
    else ref.hidden = true;
    $("#discount").hidden = ref.hidden;
    const pct = Math.round(100 * (1 - m.price / m.referencePrice));
    $("#discount").textContent = "−" + pct + " %";
    $("#saving").hidden = ref.hidden;
    $("#saving-amount").innerHTML = money(m.referencePrice - m.price);
    const end = new Date(m.promoEnd);
    $("#promo-end").hidden = ref.hidden || !(end > new Date());
    if (!$("#promo-end").hidden) $("#promo-end").textContent = "Offre −" + pct + " % jusqu’au " + localDate(end);
    $("#swatch-current").textContent = m.colorLabel;
    renderCraftsmanship(document, m.craftsmanship);
    var parts = m.name.split(/\s+[–-]\s+/);
    $("#h1-main").textContent = parts[0]; var sub = $("#h1-sub"); sub.textContent = "";
    // "&" upright: the italic ampersand reads like "Et" to some customers.
    parts.slice(1).join(" – ").split("&").forEach(function (t, i) { if (i) { var a = document.createElement("span"); a.className = "amp"; a.textContent = "&"; sub.append(a); } sub.append(t); });
    var rvp = $("#rv-product"); if (rvp) rvp.textContent = m.name;
    var lede = $("#lede"); lede.textContent = m.tagline || ""; lede.hidden = !lede.textContent;
    var dd = $("#d-desc"); dd.innerHTML = descHtml(m); dd.hidden = !dd.innerHTML;
    var bl = $("#benefits");
    bl.innerHTML = (m.benefits || []).map(function (b) { return "<li><span class=\"b-icon\">" + (b.icon || "") + "</span><span><strong>" + esc(b.title) + "</strong>" + (b.description ? '<span class="b-desc">' + esc(b.description) + "</span>" : "") + "</span></li>"; }).join("");
    bl.hidden = !(m.benefits || []).length;
    $("#acc-desc").hidden = dd.hidden && bl.hidden;
    renderShowcase(document, m.showcase);
    var specs = $("#specs");
    if (specs) { specs.innerHTML = specsHtml(m); $("#details").hidden = !specs.innerHTML; }

    var track = $("#g-track");
    track.innerHTML = m.images.map(function (im, i) {
      if (im.video) return '<div class="g-slide"><video controls playsinline preload="none" width="' + im.w + '" height="' + im.h + '" poster="' + esc(im.src) + '" src="' + esc(im.video) + '" aria-label="' + esc(im.alt) + '"></video></div>';
      return '<div class="g-slide" role="group" aria-roledescription="diapositive" aria-label="Photo ' + (i + 1) + " sur " + m.images.length + '">' +
        '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '" width="' + im.w + '" height="' + im.h + '" ' +
        (i === 0 ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async"></div>';
    }).join("");
    track.scrollLeft = 0;
    $("#g-thumbs").innerHTML = m.images.map(function (im, i) {
      return '<button type="button" class="g-thumb" data-i="' + i + '" aria-label="Voir la photo ' + (i + 1) + '"><img src="' + esc(im.thumb || im.src) + '" alt="" width="64" height="64" loading="lazy"></button>';
    }).join("");
    updateGalleryUI();
  }
  function localDate(date) {
    return date.toLocaleDateString("fr-MA", {day:"numeric", month:"long", timeZone:"Africa/Casablanca"});
  }
  function dispatchText() {
    const {shipsWithinHours, deliveryMinDays, deliveryMaxDays} = C.shipping;
    let text = "Expédiée sous " + shipsWithinHours + "h";
    if (Number.isInteger(deliveryMinDays) && deliveryMaxDays >= deliveryMinDays && Number.isInteger(deliveryMaxDays)) {
      const dispatch = Date.now() + shipsWithinHours * 3600000;
      text += " · Livraison estimée du " + localDate(new Date(dispatch + deliveryMinDays * 86400000)) + " au " + localDate(new Date(dispatch + deliveryMaxDays * 86400000));
    }
    return text;
  }
  const clock = new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Casablanca",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  function updateDispatch() {
    if (!$("#dispatch")) return; // ligne d'expédition retirée de la fiche produit
    const [h,m,s] = clock.format(new Date()).split(":").map(Number);
    const remaining = (C.shipping.sameDayCutoffHour - h) * 3600 - m * 60 - s;
    $("#dispatch").textContent = Number.isInteger(C.shipping.sameDayCutoffHour) && remaining > 0
      ? "Commandée avant " + C.shipping.sameDayCutoffHour + "h, expédiée aujourd’hui · " + Math.floor(remaining / 3600) + " h " + Math.floor(remaining % 3600 / 60) + " min"
      : dispatchText();
  }
  if (Number.isInteger(C.shipping.sameDayCutoffHour)) setInterval(updateDispatch, 1000);
  const reviewCarousel = $("#tcar");
  const reviewTabs = $("[data-review-tabs]", reviewCarousel);
  const reviewPrev = $("#tcar-prev");
  const reviewNext = $("#tcar-next");
  let reviewTrack;
  let reviewCount = 0;
  let reviewScrollTimer;
  let reviewRequest = 0;

  // La distance entre deux cartes comprend l'espace entre elles.
  const reviewStep = () => reviewTrack.children[1].offsetLeft - reviewTrack.children[0].offsetLeft;
  function resetReviewCarousel() {
    clearTimeout(reviewScrollTimer);
    reviewTrack = $("[data-review-panel]:not([hidden]) .tcar-track", reviewTabs);
    for (const copy of $$("[data-review-copy]", reviewTrack)) copy.remove();
    reviewCount = reviewTrack.children.length;
    for (const arrow of [reviewPrev, reviewNext]) {
      arrow.hidden = reviewCount < 2;
      arrow.setAttribute("aria-controls", reviewTrack.id);
    }
    if (reviewCount < 2) return;

    // Les copies permettent de franchir chaque extrémité en un seul glissement.
    const first = reviewTrack.firstElementChild.cloneNode(true);
    const last = reviewTrack.lastElementChild.cloneNode(true);
    for (const copy of [first, last]) {
      copy.setAttribute("aria-hidden", "true");
      copy.setAttribute("data-review-copy", "");
      copy.inert = true;
    }
    reviewTrack.prepend(last);
    reviewTrack.append(first);
    reviewTrack.scrollTo({ left: reviewStep(), behavior: "instant" });
  }

  function recenterReviews() {
    if (reviewCount < 2 || !reviewTrack.clientWidth) return;
    const step = reviewStep();
    const index = Math.round(reviewTrack.scrollLeft / step);
    if (index === 0) reviewTrack.scrollTo({ left: reviewCount * step, behavior: "instant" });
    if (index === reviewCount + 1) reviewTrack.scrollTo({ left: step, behavior: "instant" });
  }

  function moveReview(direction) {
    if (reviewCount < 2) return;
    recenterReviews();
    const step = reviewStep();
    const index = Math.round(reviewTrack.scrollLeft / step);
    reviewTrack.scrollTo({ left: (index + direction) * step, behavior: reduceMotion ? "instant" : "smooth" });
  }

  reviewPrev.addEventListener("click", () => moveReview(-1));
  reviewNext.addEventListener("click", () => moveReview(1));
  reviewTabs.addEventListener("review-tab-change", resetReviewCarousel);
  reviewTabs.addEventListener("keydown", (event) => {
    if (event.target !== reviewTrack.parentElement || reviewCount < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    moveReview(event.key === "ArrowLeft" ? -1 : 1);
  });
  for (const track of $$(".tcar-track", reviewTabs)) {
    if ("onscrollend" in track) {
      track.addEventListener("scrollend", () => {
        if (track === reviewTrack) recenterReviews();
      });
    } else {
      track.addEventListener("scroll", () => {
        if (track !== reviewTrack) return;
        clearTimeout(reviewScrollTimer);
        reviewScrollTimer = setTimeout(recenterReviews, 140);
      }, { passive: true });
    }
  }
  resetReviewCarousel();

  async function loadReviews(m) {
    const request = ++reviewRequest;
    for (const audio of $$("audio", reviewTabs)) if (!audio.paused) audio.pause();
    document.getElementById("review-schema")?.remove();
    const link = $("#rating-link");
    const show = (on) => { link.hidden = reviewCarousel.hidden = !on; };
    if (!crmReady) return show(false);
    try {
      const response = await fetch(crmUrl("/reviews?product=" + encodeURIComponent(m.slug)), {signal:AbortSignal.timeout(5000)});
      if (request !== reviewRequest) return;
      if (!response.ok) return show(false);
      const data = await response.json();
      if (request !== reviewRequest) return;
      const s = reviewStats(data);
      if (!s.count) return show(false);
      link.innerHTML = ratingHtml(s);
      const groups = groupReviews(s.reviews);
      for (const [format, reviews] of Object.entries(groups)) {
        const panel = $(`[data-review-panel="${format}"]`, reviewTabs);
        $(".tcar-track", panel).innerHTML = slidesHtml(reviews, format);
        $(".tcar-empty", panel).hidden = reviews.length > 0;
      }
      // Données structurées : seulement les avis liés à une vraie commande (pas de note agrégée sur des témoignages recopiés).
      const verified = s.rated.filter(r => r.verified);
      if (verified.length) {
        const graph = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)["@graph"];
        const product = graph.find(p => p.url === m.url);
        if (product) {
          const schema = document.createElement("script");
          schema.type = "application/ld+json"; schema.id = "review-schema";
          schema.textContent = JSON.stringify({"@context":"https://schema.org", "@id":product.url, "@type":"Product",name:m.name,aggregateRating:{"@type":"AggregateRating",ratingValue:Number((verified.reduce((t,r)=>t+r.rating,0)/verified.length).toFixed(1)),reviewCount:verified.length}});
          document.head.append(schema);
        }
      }
      show(true);
      selectReviewTab(reviewTabs, defaultReviewTab);
    } catch {
      if (request === reviewRequest) show(false);
    }
  }
  function updateGalleryUI() {
    var m = byId(state.modelId);
    $$("#g-track .g-slide").forEach((slide, i) => slide.toggleAttribute("inert", i !== state.slide));
    $$(".g-thumb").forEach(function (b, i) { b.setAttribute("aria-current", i === state.slide ? "true" : "false"); });
    $("#g-count").textContent = (state.slide + 1) + " / " + m.images.length;
    $("#g-prev").disabled = state.slide === 0; $("#g-next").disabled = state.slide === m.images.length - 1;
  }
  function goSlide(i) {
    var t = $("#g-track"), m = byId(state.modelId);
    i = Math.max(0, Math.min(m.images.length - 1, i));
    t.scrollTo({ left: i * t.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
    state.slide = i; updateGalleryUI();
  }
  function initGallery() {
    $("#g-track").addEventListener("click", e => {
      if (e.target.matches("img")) e.target.closest(".g-slide").classList.toggle("zoomed");
    });
    $("#g-thumbs").addEventListener("click", function (e) { var b = e.target.closest(".g-thumb"); if (b) goSlide(+b.dataset.i); });
    $("#g-prev").addEventListener("click", function () { goSlide(state.slide - 1); });
    $("#g-next").addEventListener("click", function () { goSlide(state.slide + 1); });
    $("#g-track").addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { if (e.target === e.currentTarget) { e.preventDefault(); e.currentTarget.children[state.slide]?.classList.toggle("zoomed"); } }
      if (e.key === "ArrowRight") { e.preventDefault(); goSlide(state.slide + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goSlide(state.slide - 1); }
    });
    var tmr; $("#g-track").addEventListener("scroll", function () {
      clearTimeout(tmr); tmr = setTimeout(function () {
        var t = $("#g-track"); var i = Math.round(t.scrollLeft / Math.max(1, t.clientWidth));
        if (i !== state.slide) { state.slide = i; updateGalleryUI(); }
      }, 80);
    }, { passive: true });
  }

  /* ---------- 3. Swatches (vrais boutons radio) ---------- */
  function initSwatches() {
    $("#hero-offer-list").addEventListener("change", e => {
      if (e.target.name === "hero-offer") document.getElementById("offer-" + e.target.value)?.click();
    });
    $("#duo-colors").addEventListener("change", e => {
      if (e.target.name === "duo-color") document.getElementById("b2-" + e.target.value)?.click();
    });
    $("#swatch-list").addEventListener("change", function (e) { if (e.target.name === "swatch") setModel(e.target.value); });
  }
  function syncSwatches() { var r = $("#sw-" + state.modelId); if (r) r.checked = true; }

  function defaultOfferId() { var d = (C.offers || []).filter(function (o) { return o.defaultSelected; })[0] || C.offers[0]; return d.id; }
  function initOffer() { state.offerId = defaultOfferId(); renderOffers(); renderPickers(); syncForm(); }

  /* ---------- 6. Offre + couleurs + récapitulatif + formulaire ---------- */
  var OFFERS = C.offers || [];
  function offerById(id) { return OFFERS.filter(function (o) { return o.id === id; })[0]; }
  function curOffer() { return offerById(state.offerId); }

  /** Prix des sacs de l'offre : couleur choisie, sinon prix du modèle courant (même prix sur toute la collection). */
  function bagPrices(o) {
    var ref = byId(state.modelId).price, out = [];
    for (var i = 0; i < o.qty; i++) { var p = byId(state.bags[i]); out.push(p ? p.price : ref); }
    return out;
  }
  /* Codes promo : le pourcentage et le montant viennent de la base (`POST /promo`), pas de la config.
     Config = repli si le CRM est absent ou injoignable. Un code absent / inactif / non valable pour ces sacs masque l'offre. */
  var promoCache = {}; // "CODE|id,id" → { percent, discount } | null (refusé) | "err" (injoignable)
  function bagIds(o) { var ids = []; for (var i = 0; i < o.qty; i++) ids.push(state.bags[i] || state.modelId); return ids; }
  function promoKey(o) { return o.code + "|" + bagIds(o).join(","); }
  function promoOf(o) { return o.code && crmReady ? promoCache[promoKey(o)] : undefined; }
  function offerAvailable(o) { return promoOf(o) !== null; }
  function offerPercent(o) { var r = promoOf(o); return r && r !== "err" ? r.percent : o.discountPercent; }
  function ensurePromos() {
    if (!crmReady) return;
    const pending = [];
    for (const offer of OFFERS) {
      const key = promoKey(offer);
      if (!offer.code || key in promoCache) continue;
      promoCache[key] = undefined;
      pending.push({ key, code: offer.code, ids: bagIds(offer) });
    }
    if (!pending.length) return;
    priceOffers(pending, promoCache).then(() => {
      if (OFFERS.some(o => pending.some(p => p.key === promoKey(o)))) promosChanged();
    });
  }
  async function priceOffers(pending, cache) {
    if (!pending.length) return;
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), C.order.timeoutMs);
    try {
      const results = await checkPromos(pending, ctrl.signal);
      pending.forEach(({ key }, i) => { cache[key] = results[i]; });
    } catch {
      pending.forEach(({ key }) => { cache[key] = "err"; });
    } finally {
      clearTimeout(timeout);
    }
  }
  /** Un résultat serveur est arrivé : offre masquée si le code est refusé, textes et totaux recalculés. */
  function promosChanged() {
    if (!offerAvailable(curOffer())) state.offerId = defaultOfferId();
    renderOffers(); syncForm();
  }
  function offerTotal(o) {
    var r = promoOf(o), prices = bagPrices(o);
    if (r && r !== "err") { // montant calculé par le serveur pour exactement ces sacs
      var sub = prices.reduce(function (a, b) { return a + b; }, 0), ship = Number(C.shipping.cost) || 0;
      return { quantity: prices.length, subtotal: sub, discountPercent: r.percent, discount: r.discount, shipping: ship, total: sub - r.discount + ship };
    }
    return L.computeOrder(prices, o.discountPercent, C.shipping.cost, bagIds(o));
  }

  /** Cartes d'offre (formulaire et hero). Le code promo de l'offre est appliqué sans être montré à la cliente. */
  /** Texte d'une carte écrit dans le CRM : HTML échappé, puis les repères remplacés ({prix}, {pourcentage}…). */
  function fillOffer(text, o, t) {
    var pct = offerPercent(o), discounted = pct > 0;
    var vals = {
      prix: '<b class="' + (discounted ? "offer-total" : "offer-unit") + '">' + money(discounted ? t.total : t.subtotal) + "</b>",
      prix_barre: '<s class="offer-sub">' + money(t.subtotal) + "</s>",
      pourcentage: String(pct), quantite: String(o.qty), collection: esc(BRAND), livraison: esc(shipFrag),
    };
    // Le pourcentage est mis en avant avec son signe et « % » (« −20 % ») quand ils l'entourent dans le texte.
    return esc(text)
      .replace(/([−-]?)\{pourcentage\}((?:\s|&nbsp;)*%)?/g, function (_, sign, unit) { return '<b class="offer-pct">' + sign + pct + (unit ? "\u00a0%" : "") + "</b>"; })
      .replace(/\{(prix_barre|prix|quantite|collection|livraison)\}/g, function (_, k) { return vals[k]; });
  }
  /** Cartes d'offre (formulaire et hero). Le code promo de l'offre est appliqué sans être montré à la cliente. */
  function offerCards(name, prefix) {
    return OFFERS.filter(offerAvailable).map(function (o) {
      var t = offerTotal(o), id = prefix + o.id, lines;
      if (offerPercent(o) > 0) {
        var sub = o.subtitle || "{quantite} Sacs {collection} au choix.";
        var adv = o.advantage || "{livraison} + " + (o.secondOnly ? "−{pourcentage} % sur le 2ᵉ sac" : "{pourcentage} % de réduction automatique");
        lines = '<span class="offer-line">' + fillOffer(sub, o, t) + "</span>" +
          '<span class="offer-line offer-adv"><b>Avantage :</b> ' + fillOffer(adv, o, t) + (/[.!?]\s*$/.test(adv) ? "" : ".") + "</span>" +
          '<span class="offer-line offer-est">Total : <b class="offer-total">' + money(t.total) + '</b> au lieu de <s class="offer-sub">' + money(t.subtotal) + "</s>.</span>";
      } else {
        lines = '<span class="offer-line">' + fillOffer(o.subtitle || "{quantite} Sac {collection} au choix : {prix} (+ {livraison}).", o, t) + "</span>";
      }
      return '<div class="offer"><input class="offer-input" type="radio" name="' + name + '" id="' + id + '" value="' + o.id + '"' + (o.id === state.offerId ? " checked" : "") + ">" +
        '<label class="offer-card' + (o.badge ? " is-reco" : "") + '" for="' + id + '"><span class="offer-dot" aria-hidden="true"></span><span class="offer-body">' +
        '<span class="offer-top"><strong class="offer-title">' + esc(o.title) + "</strong>" + (o.badge ? '<span class="offer-badge">' + esc(o.badge) + "</span>" : "") + "</span>" + lines + "</span></label></div>";
    }).join("");
  }
  function renderOffers() {
    $("#offer-list").innerHTML = offerCards("offer", "offer-");
    var hero = $("#hero-offer-list"); if (hero) hero.innerHTML = offerCards("hero-offer", "hero-offer-");
  }

  function renderPickers() {
    $("#bag-pickers").innerHTML = [1, 2].map(function (n) {
      return '<fieldset class="bag-set" id="bag-set-' + n + '"' + (n === 2 ? " hidden" : "") + ">" +
        '<legend><span id="bag-legend-' + n + '"></span> <span class="bag-picked" id="bag-picked-' + n + '"></span></legend>' +
        '<div class="bag-grid">' + P.map(function (p) {
          var id = "b" + n + "-" + p.id;
          return '<div class="bag-opt"><input class="bag-input" type="radio" name="bag' + n + '" id="' + id + '" value="' + p.id + '">' +
            '<label class="bag-btn" for="' + id + '"><span class="bag-circle"><img src="' + p.thumb + '" alt="" width="72" height="72" loading="lazy" decoding="async"></span>' +
            '<span class="bag-name">' + esc(p.formLabel || p.name) + "</span></label></div>";
        }).join("") + "</div>" + '<p class="err" id="e-bag' + n + '" hidden></p></fieldset>';
    }).join("");
  }

  /** Source unique d'affichage du formulaire : offre cochée, 1 ou 2 sélecteurs, couleurs cochées, récapitulatif. */
  function syncForm() {
    ensurePromos();
    var o = curOffer();
    $$('input[name="offer"], input[name="hero-offer"]').forEach(function (i) { i.checked = i.value === o.id; });
    $("#bag-set-2").hidden = o.qty < 2;
    $("#bag-legend-1").textContent = o.qty > 1 ? "2. Sac 1 : choisissez sa couleur" : "2. Choisissez la couleur de votre sac";
    $("#bag-legend-2").textContent = "Sac 2 : choisissez sa couleur";
    [1, 2].forEach(function (n) {
      var id = state.bags[n - 1], p = byId(id);
      $$('input[name="bag' + n + '"]').forEach(function (i) { i.checked = i.value === id; });
      $("#bag-picked-" + n).textContent = p ? "· " + (p.formLabel || p.name) : "";
    });
    renderSummary();
  }

  function renderSummary() {
    var o = curOffer(), t = offerTotal(o), html = "";
    for (var i = 0; i < o.qty; i++) {
      var p = byId(state.bags[i]);
      html += '<li class="s-item">' + (p ? '<img src="' + p.thumb + '" alt="" width="52" height="52">' : '<span class="s-empty" aria-hidden="true">?</span>') +
        '<span class="s-txt"><span class="s-bag">' + (o.qty > 1 ? "Sac " + (i + 1) : "Votre sac") + "</span>" +
        '<span class="s-name">' + (p ? esc(p.name) : "Couleur à choisir") + "</span></span></li>";
    }
    $("#s-items").innerHTML = html;
    var disc = t.discount > 0;
    $("#t-sub-row").hidden = !disc; $("#t-disc-row").hidden = !disc;
    $("#t-sub").innerHTML = money(t.subtotal);
    $("#t-disc-label").textContent = "Réduction " + (o.secondOnly ? "2ᵉ sac −" + offerPercent(o) + " %" : offerPercent(o) + " %");
    $("#t-disc").innerHTML = "−" + money(t.discount);
    $("#t-ship").textContent = freeShip ? "0 MAD (offerte)" : "Selon la ville — à confirmer";
    $("#t-total").innerHTML = money(t.total);
    // Les cartes d'offre affichent aussi le total estimé : on les garde synchronisées avec le prix courant
    const duo = offerById("duo"), note = $("#duo-copy");
    if (duo && note) {
      const selected = o.id === "duo";
      // The server already confirmed the offer when it rendered the page: only an explicit refusal of the code (null) hides it.
      // A browser that cannot reach the CRM (CORS, network) keeps the offer, priced with the CRM percent.
      note.hidden = !duoEligible(byId(state.modelId)) || (!selected && promoOf(duo) === null);
      $$("#duo-colors input").forEach(function (i) { var m = byId(i.value); i.disabled = !m || m.stockStatus === "out_of_stock" || !duoEligible(m); });
      $("#duo-colors").hidden = !selected;
      const color = byId(state.bags[1]);
      $("#duo-color-name").textContent = color ? "· " + color.colorLabel : "";
      if (color) $("#duo-" + color.id).checked = true;
      if (color || !selected) $("#duo-error").textContent = "";
      $$(".js-price").forEach(el => { el.textContent = money(t.total); });
    }
    // Les cartes d'offre suivent le prix du modèle et les couleurs choisies.
    var duoT = offerTotal(offerById("duo") || o);
    $$(".offer-total").forEach(function (e) { e.innerHTML = money(duoT.total); });
    $$(".offer-sub").forEach(function (e) { e.innerHTML = money(duoT.subtotal); });
    $$(".offer-unit").forEach(function (e) { e.innerHTML = money(byId(state.modelId).price); });
  }

  function selectedIds() { var o = curOffer(); return state.bags.slice(0, o.qty).filter(Boolean); }
  function selectedProducts() { return selectedIds().map(byId); }
  function orderText() {
    var o = curOffer(), names = selectedProducts().map(function (p) { return p.name; });
    return "Bonjour Maison Sabra, je souhaite commander : " + noDot(o.title) + (names.length ? " — " + names.join(" + ") : "");
  }

  var FIELD = { offer: "#offer-set", bag1: "#bag-set-1", bag2: "#bag-set-2", fullName: "#f-name", phone: "#f-phone", city: "#f-city", address: "#f-address" };
  var FOCUS = { offer: '#offer-list input:checked', bag1: '#bag-set-1 input', bag2: '#bag-set-2 input', fullName: "#f-name", phone: "#f-phone", city: "#f-city", address: "#f-address" };
  function showErrors(errs) {
    Object.keys(FIELD).forEach(function (k) {
      var el = $(FIELD[k]), msg = $("#e-" + k);
      if (!msg) return;
      if (errs[k]) { msg.textContent = errs[k]; msg.hidden = false; el.setAttribute("aria-invalid", "true"); }
      else { msg.hidden = true; el.removeAttribute("aria-invalid"); }
    });
  }
  function readForm() {
    var o = curOffer();
    return { fullName: $("#f-name").value, phone: $("#f-phone").value, city: $("#f-city").value, address: $("#f-address").value,
      notes: $("#f-notes").value, offerId: o.id, offerQty: o.qty, bags: state.bags.slice(0, o.qty),
      validIds: P.map(function (p) { return p.id; }) };
  }
  function alertBox(html) { var a = $("#form-alert"); a.innerHTML = html; a.hidden = !html; if (html) a.focus(); }
  function trackItems(t) {
    var ps = selectedProducts();
    return { content_ids: ps.map(function (p) { return String(p.wooProductId); }), content_type: "product", value: t.total, currency: C.currency, num_items: t.quantity };
  }

  function startCheckoutOnce() {
    if (state.checkoutStarted) return; state.checkoutStarted = true;
    var o = curOffer(); A.track("InitiateCheckout", trackItems(offerTotal(o)));
  }

  function initForm() {
    var form = $("#order-form");
    form.addEventListener("focusin", startCheckoutOnce);
    // Offre : changement => 1 ou 2 sélecteurs de couleur (la 1re couleur reste synchronisée avec la galerie)
    $("#offer-list").addEventListener("change", function (e) {
      if (e.target.name !== "offer" || !offerById(e.target.value)) return;
      state.offerId = e.target.value; showErrors({}); syncForm();
      var o = curOffer(); A.track("SelectOffer", { offer_id: o.id, num_items: o.qty, value: offerTotal(o).total, currency: C.currency }, { custom: true });
    });
    $("#bag-pickers").addEventListener("change", function (e) {
      var t = e.target; if (!t || (t.name !== "bag1" && t.name !== "bag2") || !byId(t.value)) return;
      if (t.name === "bag1") setModel(t.value);          // sac 1 = modèle de la galerie (met aussi à jour le formulaire)
      else { state.bags[1] = t.value; syncForm(); }
      $("#e-" + t.name).hidden = true; $("#bag-set-" + t.name.slice(3)).removeAttribute("aria-invalid");
    });
    $("#f-phone").addEventListener("blur", function () {
      var v = this.value; if (L.isValidMoroccanPhone(v)) this.value = L.formatPhoneDisplay(v);
    });
    ["f-name", "f-phone", "f-city", "f-address"].forEach(function (id) {
      $("#" + id).addEventListener("input", function () { var errs = L.validateOrder(readForm()); var k = { "f-name": "fullName", "f-phone": "phone", "f-city": "city", "f-address": "address" }[id]; if (!errs[k]) { $("#e-" + k).hidden = true; this.removeAttribute("aria-invalid"); } });
    });
    form.addEventListener("submit", onSubmit);
    window.__zmanReady = true; // le formulaire est prêt (voir le filet de sécurité dans Layout.astro)
  }

  function onSubmit(ev) {
    ev.preventDefault();
    if (state.submitting || state.done) return;
    alertBox("");
    if ($("#f-hp").value) return; // robot
    var data = readForm(), errs = L.validateOrder(data);
    showErrors(errs);
    var first = Object.keys(FIELD).filter(function (k) { return errs[k]; })[0];
    if (first) { var f = $(FOCUS[first]) || $(FIELD[first]); f.focus(); return; }

    var o = curOffer(), ps = selectedProducts();
    var btn = $("#submit-btn");
    state.submitting = true; btn.disabled = true; btn.textContent = "ENVOI EN COURS…";
    // L'offre exclusive n'est proposée que si la base reconnaît le code pour au moins une couleur.
    var wantUp = U.enabled && o.id === U.triggerOfferId && o.qty === 1 && ps.length === 1;
    (wantUp && upLive() ? loadUpPromos(ps[0].id) : Promise.resolve()).then(function () {
      capture(o, ps, data, true);
      // L'offre exclusive s'affiche AVANT l'enregistrement : la commande part (une seule fois) à la fin de ce parcours.
      if (session.upsell.status === "pending") { state.submitting = false; return go("upsell"); }
      finalize(fail);
    });
  }
  function fail(msg) {
    state.submitting = false; var b = $("#submit-btn"); b.disabled = false; b.textContent = "CONFIRMER MA COMMANDE";
    alertBox("<strong>" + msg + "</strong> Réessayez, ou contactez-nous : <a href=\"" + waHref(orderText()) + "\" rel=\"noopener\">WhatsApp</a> · <a href=\"tel:" + C.contact.phoneTel + "\">" + C.contact.phoneDisplay + "</a>.");
  }

  /** « Prénom Nom » → prénom + nom ; le repère de livraison facultatif part dans `notes` (customerNotes côté CRM). */
  function customerOf(data) {
    var parts = String(data.fullName).trim().replace(/\s+/g, " ").split(" "), notes = String(data.notes || "").trim();
    return { firstName: parts[0], lastName: parts.slice(1).join(" "), phone: L.formatPhoneDisplay(data.phone),
      address: data.address.trim(), city: data.city.trim(), notes: notes };
  }

  /** Mémorise la commande validée (rien n'est encore envoyé) et prépare l'upsell éventuel. */
  function capture(o, ps, data, upOk) {
    state.done = true;
    var simulated = !crmReady;
    var n = L.normalizePhone(data.phone);
    session = {
      clientOrderId: state.clientOrderId, orderRef: "", simulated: simulated, placed: simulated,
      customer: simulated ? null : customerOf(data),
      firstName: String(data.fullName).trim().split(/\s+/)[0] || "", phoneMasked: /^\d{10}$/.test(n) ? n.slice(0, 2) + " •• •• •• " + n.slice(8) : "",
      offerId: o.id, offerTitle: noDot(o.title), offerPct: offerPercent(o), offerDiscount: promoOf(o) && promoOf(o) !== "err" ? offerTotal(o).discount : null, offerCode: o.code || "",
      bags: ps.map(function (p) { return p.id; }), upsell: { status: "none" },
    };
    // Upsell UNIQUEMENT si : offre 1 choisie + une couleur choisie. En production, la réduction du 2e sac doit exister côté base
    // (code promo `upsell.code`) : sans ce code, l'offre n'est pas proposée (le serveur facturerait le plein tarif).
    var eligible = !!(U.enabled && upOk && (U.code || simulated) && o.id === U.triggerOfferId && o.qty === 1 && ps.length === 1);
    if (eligible) session.upsell = { status: "pending", deadline: Date.now() + (U.durationSeconds || 300) * 1000 };
    saveSession();
  }

  var finalizing = false;
  /** Enregistre la commande dans le CRM (`POST /orders`) puis ouvre la page de remerciement. */
  function finalize(onError) {
    var s = session; if (!s) return;
    if (s.placed) return go("thanks");
    if (finalizing) return; finalizing = true;
    // Un seul code promo par commande : celui de l'offre, ou celui de l'upsell s'il a été accepté.
    var promo = s.upsell && s.upsell.status === "accepted" ? U.code : s.offerCode;
    var ctrl = new AbortController(), to = setTimeout(function () { ctrl.abort(); }, C.order.timeoutMs);
    placeOrder(s.customer, s.bags, promo || null, ctrl.signal).then(function (r) {
      clearTimeout(to); finalizing = false;
      s.placed = true; s.orderRef = r.orderNumber; s.customer = null; // les coordonnées ne restent pas dans le navigateur
      saveSession();
      var ft = finalTotals(s);
      A.track("Lead", { content_ids: s.bags.map(function (id) { return String(byId(id).wooProductId); }), content_name: s.offerTitle, content_type: "product", value: ft.total, currency: C.currency, num_items: s.bags.length });
      go("thanks");
    }).catch(function (e) {
      clearTimeout(to); finalizing = false;
      onError(e && e.code === "invalid_promo" ? "Le code de l’offre n’est plus valide, votre commande n’a pas été enregistrée."
        : "Connexion impossible : votre commande n’a peut-être pas été enregistrée.");
    });
  }
  /** Erreur d'enregistrement affichée depuis les vues « offre exclusive » / « offre terminée ». */
  function finalError(msg) {
    var box = $("#up-live").hidden ? $("#up-final-err") : $("#up-alert");
    if (!box) { box = document.createElement("p"); box.id = "up-final-err"; box.className = "form-alert"; box.setAttribute("role", "alert"); box.tabIndex = -1; $("#up-expired").appendChild(box); }
    box.innerHTML = "<strong>" + msg + "</strong> Réessayez, ou contactez-nous : <a href=\"" + waHref("Bonjour Maison Sabra, ma commande " + BRAND + " n’a pas pu être envoyée.") + "\" rel=\"noopener\">WhatsApp</a> · <a href=\"tel:" + C.contact.phoneTel + "\">" + C.contact.phoneDisplay + "</a>.";
    box.hidden = false; box.focus();
  }
  function toThanks() { if (!session || session.placed) return go("thanks"); finalize(finalError); }

  /* ---------- 10. Upsell + remerciement (vues à part, navigation par #) ---------- */
  var U = C.upsell || {};
  var HASHES = { upsell: "#/offre-exclusive", thanks: "#/merci" };
  var SKEY = "zman_order_v2", memSession = null, session = null, tickId = null, expireId = null, curView = "main";
  var priceOf = function (id) { return byId(id).price; };
  var nb = function (s) { return String(s).replace(/ /g, " "); };

  function loadSession() { try { var j = sessionStorage.getItem(SKEY); if (j) return JSON.parse(j); } catch (e) {} return memSession; }
  function saveSession() { memSession = session; try { sessionStorage.setItem(SKEY, JSON.stringify(session)); } catch (e) {} }
  function clearSession() { session = null; memSession = null; try { sessionStorage.removeItem(SKEY); } catch (e) {} }
  /* Événements propres au parcours post-commande : jamais de donnée personnelle, rien en mode démonstration. */
  function trackFlow(name, params) { if (!(session && session.simulated)) A.track(name, params || {}, { custom: true }); }

  function hashFor(view) { return view === "main" ? location.pathname + location.search : view === "checkout" ? "#commander" : HASHES[view]; }
  function viewFromHash() { return location.hash === "#commander" ? "checkout" : location.hash === HASHES.upsell ? "upsell" : location.hash === HASHES.thanks ? "thanks" : "main"; }
  function clearTimers() { clearInterval(tickId); clearTimeout(expireId); tickId = expireId = null; }

  function go(view) {
    try { history.pushState(null, "", hashFor(view)); } catch (e) { /* iframe / aperçu : l'URL ne change pas, la vue change quand même */ }
    route(view);
  }

  /** Affiche la bonne vue en appliquant les garde-fous (pas d'upsell sans commande ni après expiration). */
  function route(want, force) {
    var view = want || viewFromHash();
    if (!session) session = loadSession();
    var up = session && session.upsell;
    if (view === "upsell") {
      if (up && up.status === "pending" && L.secondsLeft(up.deadline) <= 0) { up.status = "expired"; saveSession(); }
      if (!(up && up.status === "pending")) view = session ? "thanks" : "main";
    }
    if (view === "thanks" && !session) view = "main";
    if (view === "thanks" && !session.placed) { // commande pas encore envoyée : on termine l'offre exclusive, sinon on l'envoie
      if (up && up.status === "pending") view = "upsell";
      else { if (curView !== "thanks") finalize(finalError); return; }
    }
    if ((view === "main" || view === "checkout") && state.done) resetOrder(); // retour arrière après une commande : on repart d'un formulaire propre
    if (view !== (want || viewFromHash())) { try { history.replaceState(null, "", hashFor(view)); } catch (e) {} }
    if (view === curView && !force) return;
    clearTimers(); curView = view; document.body.dataset.view = view;
    $$(".view").forEach(function (v) { v.hidden = v.id !== "view-" + view; });
    const dialog = $("#view-checkout");
    if (view === "checkout") {
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      $("#f-name").focus({preventScroll:true});
    } else if (dialog.open) {
      dialog.close();
    } else if (view !== "main") {
      window.scrollTo(0, 0);
    }
    if (view === "upsell") renderUpsell(); else if (view === "thanks") renderThanks();
  }

  function resetOrder() {
    var form = $("#order-form"); form.hidden = false; form.reset();
    state.offerId = defaultOfferId(); state.bags = [state.modelId, null];
    state.clientOrderId = A.newId(); state.checkoutStarted = false; state.done = false; state.submitting = false;
    var b = $("#submit-btn"); b.disabled = false; b.textContent = "CONFIRMER MA COMMANDE";
    clearSession(); showErrors({}); syncForm();
  }

  /* --- Upsell --- */
  function upChoiceId() { var r = $('input[name="upcolor"]:checked'); return r ? r.value : null; }

  /* Upsell réel : le code `U.code` ne s'applique qu'au 2e sac (`POST /promo` interrogé avec ce seul sac) ; le pourcentage et le montant
     viennent de la base. Sans le CRM (démo), l'ancien calcul « 2e sac à −X % » de la config est conservé. */
  var upCache = {}; // "id1,id2" → { percent, discount } | null (refusé) | "err"
  function upLive() { return crmReady && !!U.code; }
  function upPromo(a, b) { return upLive() ? upCache[a + "," + b] : undefined; }
  function upValid(r) { return !!r && r !== "err"; }
  var allIds = function () { return P.map(function (p) { return p.id; }); };
  /** Couleurs proposées : toutes sauf celle déjà commandée. */
  function upChoices(firstId) { return L.upsellChoices(allIds(), firstId); }
  function upMissing(firstId) { return L.upsellChoices(allIds(), firstId).some(function (id) { return !((firstId + "," + id) in upCache); }); }
  function loadUpPromos(firstId) {
    const pending = upChoices(firstId)
      .map(id => ({ key: firstId + "," + id, code: U.code, ids: [id] }))
      .filter(({ key }) => !(key in upCache));
    return priceOffers(pending, upCache);
  }
  function upTotals(firstId, secondId) {
    var f = byId(firstId), sc = byId(secondId), ship = C.shipping.cost, r = upPromo(firstId, secondId);
    if (upValid(r)) {
      var sub = f.price + sc.price;
      return { firstPrice: f.price, secondPrice: sc.price, secondNet: sc.price - r.discount, discountPercent: r.percent, discount: r.discount, subtotal: sub, shipping: ship, total: sub - r.discount + ship };
    }
    if (upLive()) { // la base n'a pas confirmé le code : estimation locale sur toute la commande (le serveur fait foi à l'enregistrement)
      var o = L.computeOrder([sc.price], U.orderPercent, ship);
      return { firstPrice: f.price, secondPrice: sc.price, secondNet: sc.price - o.discount, discountPercent: o.discountPercent, discount: o.discount, subtotal: f.price + sc.price, shipping: ship, total: f.price + sc.price - o.discount + ship };
    }
    var t = L.computeUpsell(f.price, sc.price, U.discountPercent, ship); t.discountPercent = U.discountPercent; return t;
  }
  /** Totaux d'une commande avec upsell accepté, à partir de la session (montant serveur mémorisé si présent). */
  function upTotalsOf(s, ship) {
    var f = priceOf(s.bags[0]), sc = priceOf(s.bags[1]);
    if (s.upsell.discount != null) { var sub = f + sc; return { subtotal: sub, discount: s.upsell.discount, shipping: ship, total: sub - s.upsell.discount + ship }; }
    return L.computeUpsell(f, sc, s.upsell.pct, ship);
  }

  function renderUpsell() {
    if (upLive() && upMissing(session.bags[0])) { // rechargement de page : on relit la base
      return loadUpPromos(session.bags[0]).then(function () { if (curView === "upsell") renderUpsell(); });
    }
    var s = session, first = byId(s.bags[0]);
    $("#up-sim").hidden = !s.simulated;
    var pctOf = upTotals(s.bags[0], upChoices(s.bags[0])[0]).discountPercent;
    if (upLive()) $("#up-title").innerHTML = "Un 2<sup>e</sup> sac " + BRAND + " à <span id=\"up-pct\"></span>, rien que pour vous.";
    $("#up-pct").textContent = "−" + pctOf + " %";
    $("#up-current").innerHTML = '<img src="' + first.thumb + '" alt="" width="52" height="52"><span><small>Votre commande</small>' + esc(first.name) + " · " + nb(money(first.price)) + "</span>";
    // Les couleurs proposées excluent TOUJOURS celle déjà commandée sur la page principale.
    var ids = upChoices(s.bags[0]);
    $("#up-grid").innerHTML = ids.map(function (id) {
      var p = byId(id), n = upTotals(s.bags[0], id);
      return '<div class="up-opt"><input class="offer-input" type="radio" name="upcolor" id="up-' + id + '" value="' + id + '">' +
        '<label class="up-card" for="up-' + id + '"><span class="up-off">−' + n.discountPercent + "&nbsp;%</span>" +
        '<span class="up-img"><img src="' + p.thumb + '" alt="" width="240" height="240" loading="lazy" decoding="async"></span>' +
        '<span class="up-name">' + esc(p.formLabel || p.name) + '</span><span class="up-price"><s>' + money(p.price) + "</s><b>" + money(n.secondNet) + "</b></span></label></div>";
    }).join("");
    $("#e-up").hidden = true; $("#up-alert").hidden = true;
    $("#up-live").hidden = false; $("#up-expired").hidden = true; $("#up-bar-cta").hidden = false; $("#up-timer").hidden = false;
    var b = $("#up-accept"); b.removeAttribute("aria-busy"); b.disabled = false;
    renderUpsellSummary(); startCountdown();
    if (!s.upsell.viewed) { s.upsell.viewed = true; saveSession(); trackFlow("ViewUpsell", { value: priceOf(s.bags[0]), currency: C.currency }); }
    try { $("#up-title").focus({ preventScroll: true }); } catch (e) {}
  }

  function renderUpsellSummary() {
    var s = session, id = upChoiceId(), first = byId(s.bags[0]), second = id ? byId(id) : null;
    var t = upTotals(first.id, second ? second.id : upChoices(first.id)[0]);
    var li = function (img, label, name, price) {
      return '<li class="s-item">' + img + '<span class="s-txt"><span class="s-bag">' + label + '</span><span class="s-name">' + name + "</span></span>" + price + "</li>";
    };
    $("#up-items").innerHTML =
      li('<img src="' + first.thumb + '" alt="" width="52" height="52">', "Sac 1", esc(first.name), '<span class="s-price">' + nb(money(first.price)) + "</span>") +
      li(second ? '<img src="' + second.thumb + '" alt="" width="52" height="52">' : '<span class="s-empty" aria-hidden="true">?</span>',
         "Sac 2 · offre", second ? esc(second.name) : "Couleur à choisir",
         second ? '<span class="s-price"><s>' + nb(money(t.secondPrice)) + "</s>" + nb(money(t.secondNet)) + "</span>" : "");
    // Sans 2e sac choisi : rien d'offert à chiffrer, on n'affiche que le 1er sac + livraison.
    if (!second) t = { subtotal: first.price, discount: 0, total: first.price + t.shipping, shipping: t.shipping, discountPercent: t.discountPercent };
    $(".t-disc", $("#view-upsell")).hidden = !second;
    $("#up-sub").innerHTML = money(t.subtotal);
    $("#up-disc-label").textContent = "Offre exclusive −" + t.discountPercent + " %";
    $("#up-disc").innerHTML = "−" + money(t.discount);
    $("#up-ship").textContent = freeShip ? "0 MAD (offerte)" : "Selon la ville — à confirmer";
    $("#up-total").innerHTML = money(t.total);
    $("#up-bar-amount").innerHTML = money(t.total);
    $("#up-accept").textContent = second ? "AJOUTER À MA COMMANDE" : "CHOISIR UNE COULEUR";
  }

  function startCountdown() {
    var dl = session.upsell.deadline, total = U.durationSeconds || 300;
    function upd() {
      var left = L.secondsLeft(dl);
      $("#up-clock").textContent = L.formatCountdown(left);
      $("#up-bar").style.width = Math.min(100, left / total * 100) + "%";
      $("#up-timer").classList.toggle("is-urgent", left <= 60);
      if (left <= 0) expireUpsell();
    }
    upd(); if (curView === "upsell" && L.secondsLeft(dl) > 0) tickId = setInterval(upd, 500);
  }

  /** L'offre disparaît : plus de choix ni de bouton, message de fin, puis passage automatique au remerciement. */
  function expireUpsell() {
    clearTimers();
    if (curView !== "upsell" || !session) return;
    if (session.upsell.status === "pending") { session.upsell.status = "expired"; saveSession(); trackFlow("UpsellExpired"); }
    $("#up-live").hidden = true; $("#up-bar-cta").hidden = true; $("#up-timer").hidden = true; $("#up-expired").hidden = false;
    window.scrollTo(0, 0); try { $("#up-expired-title").focus({ preventScroll: true }); } catch (e) {}
    expireId = setTimeout(function () { if (curView === "upsell") toThanks(); }, 5000);
  }

  function acceptUpsell() {
    var s = session; if (!s || !s.upsell || s.upsell.status !== "pending") return;
    if (L.secondsLeft(s.upsell.deadline) <= 0) return expireUpsell();
    var id = upChoiceId();
    if (!id || !byId(id) || id === s.bags[0]) {
      var e = $("#e-up"); e.textContent = "Choisissez la couleur de votre 2e sac pour profiter de l’offre."; e.hidden = false;
      var f = $("#up-grid input"); if (f) f.focus(); return;
    }
    $("#e-up").hidden = true; $("#up-alert").hidden = true;
    var p = byId(id), t = upTotals(s.bags[0], id);
    var btn = $("#up-accept");
    s.bags.push(id); s.upsell.status = "accepted"; s.upsell.pct = t.discountPercent; s.upsell.discount = upLive() ? t.discount : null; s.upsell.secondId = id; saveSession();
    btn.setAttribute("aria-busy", "true"); btn.disabled = true; btn.textContent = "AJOUT EN COURS…";
    finalize(function (msg) {
      // échec : on revient à l'état « offre en cours » pour pouvoir réessayer tant que le compte à rebours court
      s.bags.pop(); s.upsell.status = "pending"; delete s.upsell.pct; delete s.upsell.discount; delete s.upsell.secondId; saveSession();
      btn.removeAttribute("aria-busy"); btn.disabled = false; renderUpsellSummary();
      finalError(/code de l’offre/.test(msg) ? "Cette offre exclusive n’est pas disponible pour le moment. Votre commande initiale est conservée : cliquez sur « Non merci » pour la confirmer." : msg);
    });
    trackFlow("UpsellAccepted", { content_ids: [String(p.wooProductId)], value: t.secondNet, currency: C.currency });
  }

  function declineUpsell() {
    var s = session; if (!s || !s.upsell) return;
    if (s.upsell.status === "pending") { s.upsell.status = "declined"; saveSession(); trackFlow("UpsellDeclined"); }
    toThanks();
  }

  /* --- Remerciement --- */
  /** Totaux FINAUX de la commande (upsell inclus) — source unique pour le récapitulatif et l'événement Purchase. */
  function finalTotals(s) {
    var ship = C.shipping.cost;
    if (s.upsell && s.upsell.status === "accepted" && s.bags.length === 2) return upTotalsOf(s, ship);
    return offerTotals(s, ship);
  }
  function offerTotals(s, ship) {
    var t = L.computeOrder(s.bags.map(priceOf), s.offerPct, ship, s.bags);
    if (s.offerDiscount != null) { t.discount = s.offerDiscount; t.total = t.subtotal - s.offerDiscount + t.shipping; }
    return t;
  }
  function summaryRows(s) {
    var ship = C.shipping.cost, rows = [], t;
    if (s.upsell && s.upsell.status === "accepted" && s.bags.length === 2) {
      t = upTotalsOf(s, ship);
      rows.push(["Sous-total", money(t.subtotal)], ["Offre exclusive −" + s.upsell.pct + " %", "−" + money(t.discount), "t-disc"]);
    } else {
      t = offerTotals(s, ship);
      if (t.discount > 0) rows.push(["Sous-total", money(t.subtotal)], ["Réduction " + s.offerPct + "%" + (s.offerCode ? " (" + s.offerCode + " appliqué)" : ""), "−" + money(t.discount), "t-disc"]);
    }
    rows.push(["Livraison", freeShip ? "0 MAD (offerte)" : "Selon la ville — à confirmer"], ["Total à payer", money(t.total), "t-total"], ["Paiement", "À la livraison (espèces)"]);
    return rows;
  }

  function renderThanks() {
    var s = session;
    $("#ty-sim").hidden = !s.simulated;
    $("#ty-eyebrow").textContent = s.simulated ? "Aperçu de la page de remerciement" : "Commande reçue";
    $("#ty-title").textContent = "Merci" + (s.firstName ? " " + s.firstName : "") + ", votre commande est bien reçue.";
    $("#ty-lede").innerHTML = "Notre équipe vous appellera <strong>dans les plus brefs délais</strong> pour confirmer votre commande" +
      (s.phoneMasked ? " au <strong>" + esc(s.phoneMasked) + "</strong>" : "") + ". Pensez à garder votre téléphone à portée de main.";
    $("#ty-ref").textContent = s.orderRef ? "Votre commande · Réf. " + String(s.orderRef).replace(/[<>&"]/g, "") : "Votre commande";
    $("#ty-items").innerHTML = s.bags.map(function (id, i) {
      var p = byId(id), tag = s.bags.length > 1 ? "Sac " + (i + 1) + (i === 1 && s.upsell && s.upsell.status === "accepted" ? " · offre" : "") : "Votre sac";
      return '<li class="s-item"><img src="' + p.thumb + '" alt="" width="52" height="52"><span class="s-txt"><span class="s-bag">' + tag + '</span><span class="s-name">' + esc(p.name) + "</span></span></li>";
    }).join("");
    $("#ty-totals").innerHTML = summaryRows(s).map(function (r) { return "<div" + (r[2] ? ' class="' + r[2] + '"' : "") + "><dt>" + esc(r[0]) + "</dt><dd>" + nb(r[1]) + "</dd></div>"; }).join("");
    var delay = C.copy && C.copy.deliveryDelay, step = function (t, d) { return "<li><div><b>" + t + "</b><span>" + d + "</span></div></li>"; };
    $("#ty-steps").innerHTML =
      step("Nous vous appelons pour confirmer", "Un membre de l’équipe Maison Sabra vous contacte pour valider votre commande, vos coloris et votre adresse de livraison.") +
      step("Préparation et expédition", delay ? "Votre commande est préparée puis expédiée. Délai de livraison : " + esc(delay) + "." :
        'Une fois la commande confirmée, elle est préparée et expédiée par Maison Sabra, selon la <a href="' + C.links.delivery + '" target="_blank" rel="noopener">politique de livraison</a>.') +
      step("Livraison partout au Maroc", freeShip ? "La livraison est offerte. Le livreur vous contacte pour convenir de la remise du colis." : "Les frais de livraison, qui dépendent de votre ville, vous sont confirmés lors de l’appel.") +
      step("Vous payez à la réception", "Le règlement se fait en espèces, à la livraison. Aucun paiement en ligne n’est demandé.");
    $("#ty-help").innerHTML = 'Une question ? <a href="' + waHref("Bonjour Maison Sabra, j’ai une question sur ma commande " + BRAND + ".") + '" rel="noopener">WhatsApp</a> · <a href="tel:' + C.contact.phoneTel + '">' + C.contact.phoneDisplay + "</a>. Un souci à la réception ? Voir la " +
      '<a href="' + C.links.returns + '" target="_blank" rel="noopener">politique de retours</a>.';
    $("#ty-back").href = C.links.collection;
    if (!s.thanksViewed) {
      s.thanksViewed = true; saveSession();
      var ft = finalTotals(s);
      trackFlow("ViewThankYou", { value: ft.total, currency: C.currency });
      if (!s.simulated) {
        // PURCHASE : la cliente a rempli le formulaire, il a été accepté, et elle atteint la page de remerciement.
        // Une seule fois par commande ; montant final (upsell inclus) ; aucune donnée personnelle ; eventID déterministe (déduplication CAPI).
        var pid = "purchase-" + s.clientOrderId;
        A.track("Purchase", { content_ids: s.bags.map(function (id) { return String(byId(id).wooProductId); }), content_type: "product", num_items: s.bags.length, value: ft.total, currency: C.currency }, { eventId: pid });
      }
    }
    try { $("#ty-title").focus({ preventScroll: true }); } catch (e) {}
  }

  function initViews() {
    window.addEventListener("popstate", function () { route(); });
    window.addEventListener("hashchange", function () { route(); });
    $("#up-grid").addEventListener("change", function () { $("#e-up").hidden = true; renderUpsellSummary(); });
    $("#up-accept").addEventListener("click", acceptUpsell);
    $("#up-decline").addEventListener("click", declineUpsell); $("#up-decline-2").addEventListener("click", declineUpsell);
    $("#up-continue").addEventListener("click", toThanks);
    route(null, true); // lien direct / rechargement : reprend l'upsell s'il court encore, sinon remerciement ou page principale
  }

  /* ---------- 9. CTA collant mobile ---------- */
  function initSticky() {
    if (!("IntersectionObserver" in window)) return;
    new IntersectionObserver(([entry]) => {
      $("#sticky-cta").hidden = entry.isIntersecting || state.done;
    }).observe($("#hero-cta"));
  }


  /* ---------- 9b. Vidéos (lecture au toucher, une seule à la fois) ---------- */
  function initReels() {
    var track = $("#reels-track"); if (!track) return;
    var vids = $$("video", track), cards = $$(".reel", track);
    var prev = $("#reels-prev"), next = $("#reels-next"), count = $("#reels-count");
    function setPlayingUI(v, on) { var b = $(".reel-play", v.parentNode); b.setAttribute("aria-pressed", on ? "true" : "false"); v.closest(".reel").classList.toggle("is-playing", on); }
    function pauseAll(except) { vids.forEach(function (v) { if (v !== except && !v.paused) { v.pause(); } setPlayingUI(v, v === except && !v.paused); }); }
    cards.forEach(function (card, i) {
      var v = $("video", card), b = $(".reel-play", card);
      function toggle() {
        if (v.paused) {
          pauseAll(v); v.muted = false;
          if (!v.controls) { v.controls = true; v.setAttribute("controlslist", "nodownload noplaybackrate"); card.classList.add("is-started"); } // barre native : pause/lecture, avancer/reculer, volume
          var p = v.play(); if (p && p.catch) p.catch(function () { v.muted = true; v.play().catch(function () {}); });
          A.track("VideoPlay", { video_index: i + 1 }, { custom: true });
        } else { v.pause(); }
      }
      b.addEventListener("click", toggle);
      v.addEventListener("click", function () { if (!v.controls) toggle(); }); // une fois la barre native active, c’est elle qui gère le clic (évite le double basculement)
      v.addEventListener("play", function () { setPlayingUI(v, true); });
      v.addEventListener("pause", function () { setPlayingUI(v, false); });
    });
    // met en pause une vidéo qui sort de l'écran
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) { var v = e.target; if (!v.paused) v.pause(); } }); }, { threshold: 0.25 });
      vids.forEach(function (v) { io.observe(v); });
    }
    if (cards.length < 2) return;
    function step() { var c = cards[0]; return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || 0) : 0; }
    function current() { return Math.max(0, Math.min(cards.length - 1, Math.round(track.scrollLeft / Math.max(1, step())))); }
    function ui() {
      count.textContent = (current() + 1) + " / " + cards.length;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    }
    prev.addEventListener("click", function () { track.scrollBy({ left: -step(), behavior: reduceMotion ? "auto" : "smooth" }); });
    next.addEventListener("click", function () { track.scrollBy({ left: step(), behavior: reduceMotion ? "auto" : "smooth" }); });
    var t; track.addEventListener("scroll", function () { clearTimeout(t); t = setTimeout(ui, 60); }, { passive: true });
    window.addEventListener("resize", ui); ui();
  }


  /* ---------- 9c. Images « moments » : photo générée si présente, sinon photo produit ---------- */
  function initMoments() {
    $$(".moment img[data-fallback]").forEach(function (im) {
      function fallback() { if (im.dataset.fb === "1") return; im.dataset.fb = "1"; im.src = im.dataset.fallback; }
      im.addEventListener("error", fallback);
      if (im.complete && im.naturalWidth === 0) fallback();
    });
  }

  /* ---------- 11. CTA tracking + init ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-cta]"); if (!a) return;
    A.track("CtaClick", { location: a.dataset.cta }, { custom: true });
  });
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]'); if (!a || a.getAttribute("href") === "#") return;
    if (a.hash === "#commander") {
      e.preventDefault();
      if (curOffer().qty === 2 && !state.bags[1]) {
        $("#duo-error").textContent = "Choisissez la couleur de votre deuxième sac.";
        $("#duo-colors input:not(:disabled)")?.focus();
        return;
      }
      go("checkout");
      return;
    }
    var t = document.getElementById(a.getAttribute("href").slice(1)); if (!t) return;
    e.preventDefault(); t.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    if (t.id === "f-name") t.focus({preventScroll:true});
    if (t.id === "order") { var f = $("#offer-list input:checked") || $("#f-name"); setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (x) {} }, reduceMotion ? 0 : 450); }
  });

  /** Chaque étape d'initialisation est isolée : une erreur ailleurs ne doit jamais empêcher le formulaire de fonctionner. */
  function safe(fn) { try { fn(); } catch (e) { if (window.console) console.error("[zman] init", fn.name, e); } }
  function init() {
    [applyStatic, initSwatches, initOffer, initGallery, initForm, initSticky, initReels, initMoments, initViews].forEach(safe);
    state.modelId = ""; // force rendu initial
    A.init(); A.track("PageView"); // le Pixel doit être chargé AVANT tout événement
    setModel(initialModelId);
    function closeCheckout() {
      if (state.submitting) return;
      history.replaceState(null, "", hashFor("main"));
      route("main");
    }
    $("#close-checkout").addEventListener("click", closeCheckout);
    $("#view-checkout").addEventListener("cancel", e => { e.preventDefault(); closeCheckout(); });
    $("#catalog-add")?.addEventListener("click", async () => {
      const bags = selectedProducts();
      if (bags.some(bag => bag.stockStatus === "out_of_stock")) return;
      if (bags.length !== curOffer().qty) {
        $("#duo-error").textContent = "Choisissez la couleur de votre deuxième sac.";
        $("#duo-colors input:not(:disabled)")?.focus();
        return;
      }
      const { addToCart, openCart } = await import("../../scripts/cart");
      for (const bag of bags) addToCart({ id: bag.slug, name: bag.name, price: bag.price, img: bag.thumb });
      // Le tiroir du panier s'ouvre pour confirmer l'ajout ; le bouton affiche aussi « Ajouté » un instant.
      openCart();
      const btn = $("#catalog-add"), label = btn.dataset.label || btn.textContent;
      btn.dataset.label = label;
      btn.textContent = "Ajouté ✓";
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { btn.textContent = label; }, 1800);
    });
    A.track("ViewContent", content(byId(initialModelId), 1)); // chaque visiteur qui arrive sur la page = ViewContent (une seule fois)
  }
  /* ---------- Avis : formulaire « Donnez votre avis » (POST /reviews, en attente de validation dans le CMS) ---------- */
  function initReviewForm() {
    var form = $("#review-form"); if (!form) return;
    var ERR = { invalid_author: ["author", "Indiquez votre prénom."], invalid_text: ["text", "Écrivez au moins quelques mots (10 caractères)."], invalid_rating: ["rating", "Choisissez une note."] };
    function fieldErr(k, msg) {
      var e = $("#e-rv-" + k); e.textContent = msg || ""; e.hidden = !msg;
      var input = k === "rating" ? null : $("#rv-" + k); if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    }
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var rating = Number((form.querySelector("input[name=rating]:checked") || {}).value || 0);
      var author = $("#rv-author").value.trim(), text = $("#rv-text").value.trim(), alert = $("#rv-alert");
      alert.hidden = true;
      fieldErr("rating", rating ? "" : ERR.invalid_rating[1]);
      fieldErr("author", author.length >= 2 ? "" : ERR.invalid_author[1]);
      fieldErr("text", text.length >= 10 ? "" : ERR.invalid_text[1]);
      var first = (!rating && form.querySelector("input[name=rating]")) || form.querySelector('[aria-invalid="true"]');
      if (first) { first.focus(); return; }
      if (!crmReady) { alert.textContent = "Les avis ne peuvent pas être envoyés en mode démonstration."; alert.hidden = false; return; }
      var btn = $("#rv-submit"); btn.disabled = true; btn.setAttribute("aria-busy", "true"); btn.textContent = "Envoi…";
      try {
        var res = await fetch(crmUrl("/reviews"), { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(10000),
          body: JSON.stringify({ product: byId(state.modelId).slug, author: author, text: text, rating: rating, website: $("#rv-website").value }) });
        var body = await res.json().catch(function () { return null; });
        if (!res.ok) {
          var known = body && ERR[body.error];
          if (known) { fieldErr(known[0], known[1]); return; }
          throw new Error(body && body.error || "server_error");
        }
        form.hidden = true; $("#rv-done").hidden = false; $("#rv-done").focus();
      } catch (e) {
        alert.textContent = "Votre avis n’a pas pu être envoyé. Vérifiez votre connexion puis réessayez.";
        alert.hidden = false;
      } finally {
        btn.disabled = false; btn.removeAttribute("aria-busy"); btn.textContent = "Envoyer mon avis";
      }
    });
  }
  initReviewForm();
  init();
})();
