/** Keep uploaded originals out of storefront image requests, on both server and client. */
export function optimizedImage(src: string, width: number, production = import.meta.env?.PROD ?? false): string {
  if (!production || !/^https?:\/\//.test(src)) return src;
  return `/_vercel/image?${new URLSearchParams({ url: src, w: String(width), q: "75" })}`;
}

/** Normalize the store API's media objects, including nested galleries, reviews and stories.
 * Videos/audio keep their original URLs. Resized CMS copies reduce optimizer origin traffic.
 */
export function optimizeMedia<T>(value: T, production = import.meta.env?.PROD ?? false): T {
  if (Array.isArray(value)) return value.map(item => optimizeMedia(item, production)) as T;
  if (!value || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const result = Object.fromEntries(Object.entries(source).map(([key, item]) => [key, optimizeMedia(item, production)]));
  if (typeof source.url === "string" && source.sizes && typeof source.sizes === "object" && source.kind !== "video") {
    const sizes = source.sizes as Record<string, string>;
    result.url = optimizedImage(source.url, 1200, production);
    result.sizes = {
      480: optimizedImage(sizes[480] || sizes[800] || source.url, 480, production),
      800: optimizedImage(sizes[800] || source.url, 800, production),
    };
  }
  // Legacy product image fields and video posters are plain URLs.
  for (const key of ["image", "image2"] as const) {
    if (typeof source[key] !== "string") continue;
    const sizes = (source[`${key}_sizes`] || {}) as Record<string, string>;
    result[key] = optimizedImage(source[key], 1200, production);
    result[`${key}_sizes`] = {
      480: optimizedImage(sizes[480] || sizes[800] || source[key], 480, production),
      800: optimizedImage(sizes[800] || source[key], 800, production),
    };
  }
  if (typeof source.poster === "string") result.poster = optimizedImage(source.poster, 800, production);
  return result as T;
}
