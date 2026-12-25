/**
 * LocaHome Cloudflare Worker.
 * Static files and SPA fallback are handled by the Workers Assets binding.
 * Scheduled email delivery runs only when all server secrets are configured.
 */
export default {
  async fetch(request, env) {
    if (!env.ASSETS) {
      return new Response("LocaHome assets are not configured.", { status: 500 });
    }

    const upstream = await env.ASSETS.fetch(request);
    const headers = new Headers(upstream.headers);

    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("X-Permitted-Cross-Domain-Policies", "none");
    headers.set("X-Download-Options", "noopen");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=(self)");
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

    return new Response(
      request.method === "HEAD" || upstream.status === 204 || upstream.status === 304
        ? null
        : upstream.body,
      {
        status: upstream.status,
        statusText: upstream.statusText,
        headers
      }
    );
  },

  async scheduled(_controller, env, ctx) {
    ctx.waitUntil((async () => {
      const required = [
        "SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
        "RESEND_API_KEY",
        "EMAIL_FROM_ADDRESS"
      ];
      const missing = required.filter((key) => !env[key]);
      if (missing.length) {
        console.warn("LocaHome email dispatcher is paused; missing Worker secrets:", missing.join(", "));
        return;
      }

      const baseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
      const response = await fetch(baseUrl + "/functions/v1/marketplace-email-dispatcher", {
        method: "POST",
        headers: {
          authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          "content-type": "application/json",
          "x-resend-api-key": env.RESEND_API_KEY,
          "x-email-from-address": env.EMAIL_FROM_ADDRESS
        },
        body: "{}",
        signal: AbortSignal.timeout(20_000)
      });

      const responseBody = await response.text();
      if (!response.ok) {
        throw new Error("LocaHome email dispatcher failed (" + response.status + "): " + responseBody.slice(0, 500));
      }
      let result;
      try {
        result = responseBody ? JSON.parse(responseBody) : {};
      } catch {
        throw new Error("LocaHome email dispatcher returned an invalid JSON response.");
      }
      console.log("LocaHome email batch:", JSON.stringify(result));
    })());
  }
};
