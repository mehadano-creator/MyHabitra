import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("./TrustCenter.jsx",import.meta.url),"utf8");
test("trust center submits private verification documents through the protected RPC",()=>{
 assert.match(source,/locahome-verification/);
 assert.match(source,/submit_verification_request/);
 assert.match(source,/get_my_verification_requests/);
 assert.match(source,/createSignedUrl\(path,60\)/);
});
test("moderation uses administrator RPCs and checks platform-admin status",()=>{
 for(const rpc of ["is_platform_admin","admin_list_verification_requests","admin_list_reports","admin_list_users","admin_list_properties","admin_review_verification_request","admin_update_marketplace_report","admin_set_user_suspension","admin_set_property_moderation","admin_list_hotels","admin_review_hotel"])assert.ok(source.includes(rpc));
});
const detail=readFileSync(new URL("./PropertyDetailModal.jsx",import.meta.url),"utf8");
const app=readFileSync(new URL("../App.jsx",import.meta.url),"utf8");
test("rental reports use the protected server-side report submission RPC",()=>{
 assert.match(detail,/submit_marketplace_report/);
 assert.match(detail,/p_target_type:"property"/);
 assert.match(detail,/p_description:reportDescription\.trim\(\)/);
});
test("rental detail URLs load directly and only expose published available non-archived rentals",()=>{
 assert.match(app,/new URLSearchParams\(window\.location\.search\)\.get\("rental"\)/);
 assert.match(app,/eq\("availability_status","available"\)/);
 assert.match(app,/is\("owner_archived_at",null\)/);
 assert.match(app,/locahome-rental-schema/);
 assert.match(app,/rel="canonical"/);
 assert.ok(app.includes('href={"/?rental="+'));
});
test("the main marketplace exposes all six supported language choices",()=>{
 for(const locale of ["fr","en","ar","de","es","it"])assert.ok(app.includes(locale+":"));
});
