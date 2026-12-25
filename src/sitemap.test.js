import test from "node:test";
import assert from "node:assert/strict";
import { renderSitemap, escapeXml, fetchPublishedRentals } from "../scripts/generate-sitemap.mjs";

test("sitemap includes the homepage and every published rental detail URL",()=>{
 const xml=renderSitemap([{id:"rental 123",created_at:"2026-12-24T10:00:00Z"}],"2026-12-25");
 assert.match(xml,/<loc>https:\/\/applocahome\.mehadano\.workers\.dev\/\?<\/loc>/);
 assert.match(xml,/<loc>https:\/\/applocahome\.mehadano\.workers\.dev\/\?rental=rental%20123<\/loc>/);
 assert.match(xml,/<lastmod>2026-12-24<\/lastmod>/);
});
test("sitemap XML escapes user-controlled URL content",()=>{
 assert.equal(escapeXml("A&B <rental>"),"A&amp;B &lt;rental&gt;");
});
test("sitemap fetch requests only published, available rental listings",async()=>{
 let requested;
 const rows=await fetchPublishedRentals({url:"https://example.supabase.co",key:"public-key",fetchImpl:async(url,init)=>{
  requested={url:String(url),init};return new Response(JSON.stringify([{id:"1",created_at:"2026-12-25"}]),{status:200});
 }});
 assert.equal(rows.length,1);
 assert.match(requested.url,/type=eq\.Rent/);
 assert.match(requested.url,/moderation_status=eq\.published/);
 assert.match(requested.url,/availability_status=eq\.available/);
 assert.match(requested.url,/owner_archived_at=is\.null/);
});
