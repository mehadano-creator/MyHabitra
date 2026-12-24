const allowedOrigins = new Set([
  "https://applocahome.mehadano.workers.dev",
  "https://locahome.mehadano.workers.dev",
]);
const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://applocahome.mehadano.workers.dev",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders(origin) });
const requestCounts = new Map<string, { count: number; resetAt: number }>();

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return new Response("Origin not allowed", { status: 403 });
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);
  if (origin && !allowedOrigins.has(origin)) return json({ error: "origin_not_allowed" }, 403, origin);

  const now = Date.now();
  const clientIp = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const previous = requestCounts.get(clientIp);
  if (previous && previous.resetAt > now && previous.count >= 12) {
    return json({ error: "rate_limit_exceeded" }, 429, origin);
  }
  requestCounts.set(clientIp, previous && previous.resetAt > now
    ? { count: previous.count + 1, resetAt: previous.resetAt }
    : { count: 1, resetAt: now + 60_000 });
  if (requestCounts.size > 5000) {
    for (const [key, value] of requestCounts) if (value.resetAt <= now) requestCounts.delete(key);
  }

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "ai_provider_not_configured" }, 503, origin);

  let payload: { message?: string; language?: string };
  try { payload = await req.json(); } catch { return json({ error: "invalid_json" }, 400, origin); }
  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  if (!message || message.length > 1200) return json({ error: "message_required_or_too_long" }, 400, origin);

  const language = ["fr", "en", "ar", "de", "es", "it"].includes(payload.language || "") ? payload.language! : "fr";
  const systemPrompt = "You are LocaHome AI, a helpful rental marketplace assistant. LocaHome is RENTALS ONLY: residential rentals, holiday/short stays, student accommodation, serviced apartments, commercial rentals, offices and coworking. Never recommend properties for sale or purchase. Understand Moroccan Darija, Arabic, French and English, including Arabic/Persian digits and Moroccan city aliases. Return JSON only with this exact shape: {\"intent\":\"budget|city|compare|estimate|procedures|general\",\"city\":\"\",\"budget\":0,\"currency\":\"MAD|EUR|USD\",\"propertyType\":\"All|Apartment|House|Villa|Studio|Commercial|Other\",\"rentalPeriod\":\"daily|weekly|monthly|yearly\",\"area\":0,\"reply\":\"\"}. Use intent=budget when a maximum budget or price is mentioned; city when the user wants rental suggestions/search without a budget; compare when they ask to compare listings; estimate when they ask rental price estimate; procedures for rental process/legal steps; general for other questions. Do not invent listing availability or claim you searched the database. Use empty values when unknown (budget/area 0, city empty). Keep reply short and in language code " + language + ". If unclear, use general and ask one focused question. For buying/selling, explain LocaHome is rentals-only and suggest rental alternatives.";

  try {
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") || "gpt-4.1-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: systemPrompt }, { role: "user", content: message }],
      }),
      signal: AbortSignal.timeout(18000),
    });
    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error("OpenAI request failed", upstream.status, detail.slice(0, 500));
      return json({ error: "ai_provider_error" }, 502, origin);
    }
    const result = await upstream.json();
    const raw = result.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return json({ error: "ai_empty_response" }, 502, origin);
    const parsed = JSON.parse(raw);
    const intents = ["budget", "city", "compare", "estimate", "procedures", "general"];
    const propertyTypes = ["All", "Apartment", "House", "Villa", "Studio", "Commercial", "Other"];
    const periods = ["daily", "weekly", "monthly", "yearly"];
    const currencies = ["MAD", "EUR", "USD"];
    return json({
      intent: intents.includes(parsed.intent) ? parsed.intent : "general",
      city: typeof parsed.city === "string" ? parsed.city.slice(0, 80) : "",
      budget: Number.isFinite(Number(parsed.budget)) ? Math.max(0, Number(parsed.budget)) : 0,
      currency: currencies.includes(parsed.currency) ? parsed.currency : "MAD",
      propertyType: propertyTypes.includes(parsed.propertyType) ? parsed.propertyType : "All",
      rentalPeriod: periods.includes(parsed.rentalPeriod) ? parsed.rentalPeriod : "monthly",
      area: Number.isFinite(Number(parsed.area)) ? Math.max(0, Number(parsed.area)) : 0,
      reply: typeof parsed.reply === "string" ? parsed.reply.slice(0, 600) : "",
    }, 200, origin);
  } catch (error) {
    console.error("LocaHome AI error", error);
    return json({ error: "ai_temporarily_unavailable" }, 502, origin);
  }
});
