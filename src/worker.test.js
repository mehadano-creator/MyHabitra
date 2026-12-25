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
  assert.equal(response.headers.get("x-permitted-cross-domain-policies"), "none");
  assert.equal(response.headers.get("x-download-options"), "noopen");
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


test("scheduled email delivery stays paused when required secrets are missing", async () => {
  let scheduledTask;
  let fetchCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { fetchCalls += 1; return new Response("{}"); };
  try {
    worker.scheduled({}, {}, { waitUntil: (task) => { scheduledTask = task; } });
    await scheduledTask;
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(fetchCalls, 0);
});

test("scheduled email delivery calls the authenticated dispatcher with a timeout", async () => {
  let scheduledTask;
  let capturedRequest;
  const env = {
    SUPABASE_URL: "https://project.supabase.co/",
    SUPABASE_SERVICE_ROLE_KEY: "server-only-key",
    RESEND_API_KEY: "resend-secret",
    EMAIL_FROM_ADDRESS: "LocaHome <notifications@example.com>"
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    capturedRequest = { url, init };
    return new Response(JSON.stringify({ claimed: 0, sent: 0, failed: 0 }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  try {
    worker.scheduled({}, env, { waitUntil: (task) => { scheduledTask = task; } });
    await scheduledTask;
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(capturedRequest.url, "https://project.supabase.co/functions/v1/marketplace-email-dispatcher");
  assert.equal(capturedRequest.init.method, "POST");
  assert.equal(capturedRequest.init.headers.authorization, "Bearer server-only-key");
  assert.equal(capturedRequest.init.headers["x-resend-api-key"], "resend-secret");
  assert.equal(capturedRequest.init.headers["x-email-from-address"], env.EMAIL_FROM_ADDRESS);
  assert.equal(capturedRequest.init.signal instanceof AbortSignal, true);
});
