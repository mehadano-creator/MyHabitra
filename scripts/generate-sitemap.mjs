import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const SITE_URL = "https://applocahome.mehadano.workers.dev";
const PAGE_SIZE = 1000;

export function escapeXml(value) {
  return String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
}

export function renderSitemap(properties, today = new Date().toISOString().slice(0,10)) {
  const urls = [
    { loc: SITE_URL + "/", lastmod: today, priority: "1.0", changefreq: "daily" },
    ...properties.map((property) => ({
      loc: SITE_URL + "/?rental=" + encodeURIComponent(String(property.id)),
      lastmod: property.created_at ? new Date(property.created_at).toISOString().slice(0,10) : today,
      priority: "0.8",
      changefreq: "weekly"
    }))
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url>
    <loc>${escapeXml(url.loc)}</loc>
    <lastmod>${escapeXml(url.lastmod)}</lastmod>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`).join("\n")}
</urlset>
`;
}

async function getConfig() {
  let source = "";
  try { source = await readFile(resolve("src/supabase.js"), "utf8"); } catch {}
  const fallbackUrl = source.match(/DEFAULT_SUPABASE_URL\s*=\s*"([^"]+)"/)?.[1] || "";
  const fallbackKey = source.match(/DEFAULT_SUPABASE_PUBLISHABLE_KEY\s*=\s*"([^"]+)"/)?.[1] || "";
  const url = (process.env.VITE_SUPABASE_URL || fallbackUrl).replace(/\/+$/,"");
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || fallbackKey;
  if (!url || !key) throw new Error("Supabase public configuration is required to generate the rental sitemap.");
  return { url, key };
}

export async function fetchPublishedRentals({ url, key, fetchImpl = fetch }) {
  const rows = [];
  for (let offset = 0; offset < 10000; offset += PAGE_SIZE) {
    const endpoint = new URL(url + "/rest/v1/properties");
    endpoint.searchParams.set("select","id,created_at");
    endpoint.searchParams.set("type","eq.Rent");
    endpoint.searchParams.set("moderation_status","eq.published");
    endpoint.searchParams.set("availability_status","eq.available");
    endpoint.searchParams.set("owner_archived_at","is.null");
    endpoint.searchParams.set("order","created_at.desc");
    endpoint.searchParams.set("limit",String(PAGE_SIZE));
    const response = await fetchImpl(endpoint, {
      headers: { apikey:key, authorization:"Bearer "+key, range: offset+"-"+(offset+PAGE_SIZE-1) }
    });
    if (!response.ok) throw new Error("Supabase sitemap query failed ("+response.status+").");
    const page = await response.json();
    if (!Array.isArray(page)) throw new Error("Supabase returned an invalid rental sitemap response.");
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

async function main() {
  const { url, key } = await getConfig();
  const properties = await fetchPublishedRentals({ url, key });
  const output = resolve("public/sitemap.xml");
  await mkdir(dirname(output), { recursive:true });
  await writeFile(output, renderSitemap(properties), "utf8");
  process.stdout.write("Generated sitemap with "+properties.length+" published rental URLs.\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
