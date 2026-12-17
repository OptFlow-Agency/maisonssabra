import type { APIRoute } from "astro";
import { timingSafeEqual } from "node:crypto";
import { dangerouslyDeleteByTag } from "@vercel/functions";
import { catalogTag } from "../../lib/catalog-cache";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const secret = process.env.CATALOG_REFRESH_SECRET;
  if (!secret) return new Response(null, { status: 503 });
  const expected = Buffer.from(`Bearer ${secret}`);
  const auth = Buffer.from(request.headers.get("authorization") ?? "");
  if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
    return new Response(null, { status: 401 });
  }
  // The first visitor after a save must get a fresh render.
  await dangerouslyDeleteByTag(catalogTag);
  return new Response(null, { status: 204 });
};
