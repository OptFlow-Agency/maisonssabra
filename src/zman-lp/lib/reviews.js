/**
 * Avis clientes du CMS (Ventes → Avis, statut « Approuvé »), partagés par le rendu serveur (Hero.astro) et le
 * changement de coloris (app.js) pour un balisage identique. Aucun avis : chaîne vide, et l'interface masque la ligne
 * de note comme le carrousel. « Achat vérifié » n'apparaît que pour un avis lié à une vraie commande.
 */
import { esc } from "./copy.js";

/** Avis affichables, nombre, moyenne (sur les avis notés) et libellé « 5 · 3 avis ». */
export function reviewStats(data) {
  const reviews = (data?.reviews || []).filter((r) => r.author && (r.text || r.audio));
  const rated = reviews.filter((r) => r.rating >= 1 && r.rating <= 5);
  const average = rated.length ? rated.reduce((s, r) => s + r.rating, 0) / rated.length : null;
  const count = reviews.length;
  const label = count ? (average ? average.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " · " : "") + count + " avis" : "";
  return { reviews, rated, average, count, label };
}

const stars = (n) => "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));
const isArabic = (t) => /[؀-ۿ]/.test(t);

/** Contenu du lien de note sous le titre. */
export function ratingHtml(s) {
  if (!s.count) return "";
  return (s.average ? `<span class="rl-stars" aria-hidden="true">${stars(s.average)}</span> ` : "") + `<span>${esc(s.label)}</span>`;
}

/** Diapositives du carrousel d'avis. */
export function slidesHtml(reviews, format) {
  return reviews.map((r) => {
    const ar = isArabic(r.text);
    return `<li><figure>${r.rating ? `<span class="rl-stars" aria-label="${r.rating} sur 5">${stars(r.rating)}</span>` : ""}` +
      (format === "text" ? `<blockquote lang="${ar ? "ar" : "fr"}"${ar ? ' dir="rtl"' : ""}>«&nbsp;${esc(r.text)}&nbsp;»</blockquote>` :
        `<audio controls preload="none" src="${esc(r.audio)}" aria-label="Avis audio de ${esc(r.author)}"></audio>`) +
      `<figcaption>${esc(r.author)}${r.verified ? " · Achat vérifié" : ""}</figcaption></figure></li>`;
  }).join("");
}
