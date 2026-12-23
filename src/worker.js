/**
 * LocaHome Cloudflare Worker.
 * Static files and SPA fallback are handled by the Workers Assets binding.
 * Apply defensive browser security headers without caching authenticated data.
 */
export default {
  async fetch(request, env) {
    if (!env.ASSETS) {
      return new Response("LocaHome assets are not configured.", { status: 500 });
    }

    const upstream = await env.ASSETS.fetch(request);
    const headers = new Headers(upstream.headers);

    headers.set("X-Content-Type-Options", "nosniff");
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
};
