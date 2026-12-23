import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

test("adds defensive security headers to successful asset responses", async () => {
  const response = await worker.fetch(
    new Request("https://locahome.example/"),
    { ASSETS: { fetch: async () => new Response("ok", { status: 200 }) } }
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(response.headers.get("strict-transport-security"), "max-age=31536000; includeSubDomains");
  assert.match(response.headers.get("permissions-policy"), /geolocation=\(self\)/);
  assert.equal(await response.text(), "ok");
});

test("keeps HEAD responses bodyless while applying security headers", async () => {
  const response = await worker.fetch(
    new Request("https://locahome.example/", { method: "HEAD" }),
    { ASSETS: { fetch: async () => new Response(null, { status: 200 }) } }
  );

  assert.equal(response.status, 200);
  assert.equal(response.body, null);
  assert.equal(response.headers.get("x-frame-options"), "DENY");
});

test("returns a clear configuration error when the assets binding is missing", async () => {
  const response = await worker.fetch(new Request("https://locahome.example/"), {});

  assert.equal(response.status, 500);
  assert.equal(await response.text(), "LocaHome assets are not configured.");
});
