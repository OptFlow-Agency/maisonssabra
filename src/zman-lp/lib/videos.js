/**
 * Vidéos « Le sac en mouvement » du produit (CMS : onglet Content → Showcase videos, 5 Mo max chacune).
 * Partagé par le rendu serveur (Hero.astro) et le changement de coloris (app.js). Sans vidéo produit, les films de la collection prennent le relais.
 */
import { esc } from "./copy.js";

// Collection films fill the showcase when the selected model has no CMS clips.
export function showcaseVideos(model) {
  if (model.videos?.length) return model.videos;
  const clips = model.collection === "bladi"
    ? [["maisonsabra-craft", "Le savoir-faire de Maison Sabra"]]
    : [["zman-ugc-3", "La collection Z’man portée"], ["zman-deballage-rouge", "Le coffret Z’man rouge"]];
  return clips.map(([file, caption]) => ({
    url: `/assets/videos/${file}.mp4`,
    poster: `/assets/videos/${file}.jpg`,
    caption,
  }));
}

export function videosHtml(videos) {
  return (videos || []).map((v) => {
    const label = esc(v.caption || "Vidéo");
    return `<figure class="vcard"><div class="vcard-frame">` +
      `<video src="${esc(v.url)}"${v.poster ? ` poster="${esc(v.poster)}"` : ""} preload="${v.poster ? "none" : "metadata"}" playsinline loop width="${v.width || 540}" height="${v.height || 960}" aria-label="${label}"></video>` +
      `<button class="vcard-play" type="button" aria-label="Lire : ${label}" aria-pressed="false"><span aria-hidden="true"></span></button>` +
      `</div><figcaption>${label}</figcaption></figure>`;
  }).join("");
}
