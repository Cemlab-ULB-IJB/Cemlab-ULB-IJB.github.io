import type { APIRoute } from "astro";

import { getDirections } from "../directions.ts";

export const GET: APIRoute = async ({ site }) => {
  const paths = [
    "",
    "research/",
    "people/",
    "publications/",
    "contact/",
  ].concat((await getDirections()).map(({ id }) => `research/${id}/`));
  const urls = paths.map(
    (path) => `<url><loc>${new URL(path, site)}</loc></url>`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
  );
};
