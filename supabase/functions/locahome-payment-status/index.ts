import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("LOCAHOME_ALLOWED_ORIGIN") || "https://applocahome.mehadano.workers.dev",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return reply(503, { error: "payment_status_not_configured" });

  const authorization = req.headers.get("Authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) return reply(401, { error: "authentication_required" });

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser();
  const user = authData && authData.user;
  if (authError || !user) return reply(401, { error: "invalid_session" });

  let input: { paymentId?: string };
  try {
    input = await req.json();
  } catch {
    return reply(400, { error: "invalid_json" });
  }
  const paymentId = input.paymentId;
  if (typeof paymentId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(paymentId)) {
    return reply(400, { error: "invalid_payment_reference" });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: payment, error } = await admin.from("payment_transactions")
    .select("id,payer_id,status,amount_minor,currency,paid_at,booking_type")
    .eq("id", paymentId)
    .eq("payer_id", user.id)
    .eq("provider", "aslan")
    .maybeSingle();

  if (error) return reply(503, { error: "payment_status_lookup_failed" });
  if (!payment) return reply(404, { error: "payment_not_found" });

  return reply(200, {
    paymentId: payment.id,
    status: payment.status,
    amountMinor: payment.amount_minor,
    currency: payment.currency,
    paidAt: payment.paid_at,
    bookingType: payment.booking_type,
  });
});
