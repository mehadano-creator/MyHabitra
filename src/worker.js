/**
 * LocaHome Cloudflare Worker.
 * Static files and SPA fallback are handled by the Workers Assets binding.
 */
export default {
  async fetch(request, env) {
    if (!env.ASSETS) {
      return new Response("LocaHome assets are not configured.", { status: 500 });
    }

    return env.ASSETS.fetch(request);
  },
};
