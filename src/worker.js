/**
 * LocaHome Cloudflare Worker
 * Serves the SPA (Single Page Application) built from Vite to dist/
 * Routes all non-asset requests to index.html for client-side routing
 */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // Define static asset patterns to serve directly
    const isAsset =
      pathname.startsWith('/assets/') ||
      pathname.startsWith('/brand/') ||
      /\.[a-z0-9]+$/i.test(pathname); // Matches any file with extension

    try {
      // If it's an asset request, fetch it directly
      if (isAsset) {
        return fetch(request);
      }

      // For all other requests (SPA routes), try to fetch the requested path first
      // This allows direct access to actual files if they exist
      const response = await fetch(request);

      // If the file exists, return it
      if (response.status !== 404) {
        return response;
      }

      // If it's a 404 (route doesn't exist as a file), serve index.html
      // This enables client-side routing in the React app
      // Create a clean headers object to avoid invalid header values
      const cleanHeaders = new Headers();
      for (const [key, value] of request.headers.entries()) {
        // Skip problematic headers that Cloudflare doesn't allow
        if (!['host', 'connection', 'transfer-encoding', 'cf-connecting-ip', 'cf-ipcountry', 'cf-ray', 'cf-request-id', 'x-forwarded-for'].includes(key.toLowerCase())) {
          try {
            cleanHeaders.set(key, value);
          } catch (e) {
            // Skip headers that fail validation
            console.warn(`Skipping invalid header: ${key}`);
          }
        }
      }

      const indexRequest = new Request(new URL('/index.html', url).toString(), {
        method: 'GET',
        headers: cleanHeaders,
      });
      return fetch(indexRequest);
    } catch (error) {
      console.error('Worker error:', error);
      // Return a 500 error response
      return new Response('Internal Server Error', { status: 500 });
    }
  },
};
