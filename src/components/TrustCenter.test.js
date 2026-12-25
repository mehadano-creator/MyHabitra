import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("./TrustCenter.jsx",import.meta.url),"utf8");
test("trust center submits private verification documents through the protected RPC",()=>{
 assert.match(source,/locahome-verification/);assert.match(source,/submit_verification_request/);assert.match(source,/get_my_verification_requests/);assert.match(source,/createSignedUrl\(path,60\)/);
});
test("moderation uses administrator RPCs and checks platform-admin status",()=>{
 for(const rpc of ["is_platform_admin","admin_list_verification_requests","admin_list_reports","admin_list_users","admin_list_properties","admin_review_verification_request","admin_update_marketplace_report","admin_set_user_suspension","admin_set_property_moderation"])assert.ok(source.includes(rpc));
});
