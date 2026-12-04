import type { CmsCraftsmanship } from "./cms";

/** The store API only returns verified craftsmanship. Empty content stays hidden. */
export function renderCraftsmanship(root: ParentNode, craft?: CmsCraftsmanship | null) {
  const section = root.querySelector<HTMLElement>("[data-product-craft]");
  if (!section) return;
  section.hidden = !(craft?.title || craft?.story?.length);
  const title = section.querySelector<HTMLElement>("[data-craft-title]")!;
  title.textContent = craft?.title || "";
  title.hidden = !craft?.title;
  section.querySelector("[data-craft-story]")!.replaceChildren(...(craft?.story || []).map(text => {
    const p = document.createElement("p");
    p.textContent = text;
    return p;
  }));
  const image = section.querySelector<HTMLImageElement>("[data-craft-image]")!;
  const im = craft?.image;
  image.hidden = !im;
  if (im) {
    image.src = im.sizes?.[800] || im.url;
    image.alt = im.alt || "";
    if (im.width) image.width = im.width; else image.removeAttribute("width");
    if (im.height) image.height = im.height; else image.removeAttribute("height");
  } else {
    image.removeAttribute("src");
    image.removeAttribute("width");
    image.removeAttribute("height");
    image.alt = "";
  }
}
