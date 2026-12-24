import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://applocahome.mehadano.workers.dev",
  "Access-Control-Allow-Headers": "content-type, x-webhook-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

async function sha256Hex(value: string) {
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}

async function verifySignature(rawBody: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(",").map((part) => {
    const index = part.indexOf("=");
    return index > 0 ? [part.slice(0, index).trim(), part.slice(index + 1).trim()] : ["", ""];
  }));
  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !/^\d+$/.test(timestamp) || !signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isSafeInteger(age) || age > 300) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`));
  return constantTimeEqual(signature.toLowerCase(), toHex(new Uint8Array(signed)));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response(405, { error: "method_not_allowed" });

  const webhookSecret = Deno.env.get("ASLAN_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!webhookSecret || !supabaseUrl || !serviceKey) return response(503, { error: "webhook_not_configured" });

  const rawBody = await req.text();
  const signature = req.headers.get("X-Webhook-Signature") || req.headers.get("x-webhook-signature") || "";
  if (!await verifySignature(rawBody, signature, webhookSecret)) {
    return response(401, { error: "invalid_webhook_signature" });
  }

  let event: Record<string, any>;
  try { event = JSON.parse(rawBody); } catch { return response(400, { error: "invalid_json" }); }

  const eventType = String(event.event || event.type || "");
  const eventId = String(event.id || event.eventId || await sha256Hex(rawBody));
  const data = event.data && typeof event.data === "object" ? event.data : event;
  const metadata = data.metadata || data.checkoutSession?.metadata || event.metadata || {};
  const paymentId = metadata.locahomePaymentId;
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: insertError } = await admin.from("payment_webhook_events").upsert({
    provider: "aslan",
    provider_event_id: eventId,
    event_type: eventType || "unknown",
    payload: event,
    processing_status: "received",
  }, { onConflict: "provider,provider_event_id", ignoreDuplicates: true });
  if (insertError) return response(503, { error: "webhook_event_store_failed" });

  if (!["payment.succeeded", "payment.failed", "payment.expired", "payment.pending_cash"].includes(eventType)) {
    await admin.from("payment_webhook_events").update({
      processing_status: "ignored", processed_at: new Date().toISOString(),
    }).eq("provider", "aslan").eq("provider_event_id", eventId);
    return response(200, { received: true, processed: "ignored" });
  }

  if (typeof paymentId !== "string") {
    await admin.from("payment_webhook_events").update({
      processing_status: "failed",
      processing_error: "Missing metadata.locahomePaymentId; payment was not changed.",
    }).eq("provider", "aslan").eq("provider_event_id", eventId);
    return response(202, { received: true, processed: false });
  }

  const { data: payment, error: paymentError } = await admin.from("payment_transactions")
    .select("id,status,amount_minor,currency,provider")
    .eq("id", paymentId).eq("provider", "aslan").maybeSingle();
  if (paymentError || !payment) {
    await admin.from("payment_webhook_events").update({
      processing_status: "failed", processing_error: "Payment transaction not found.",
    }).eq("provider", "aslan").eq("provider_event_id", eventId);
    return response(202, { received: true, processed: false });
  }

  const amount = Number(data.amount ?? data.transaction?.amount);
  const currency = String(data.currency ?? data.transaction?.currency ?? "MAD");
  if (!Number.isSafeInteger(amount) || amount !== Number(payment.amount_minor) || currency !== payment.currency) {
    await admin.from("payment_webhook_events").update({
      processing_status: "failed", processing_error: "Provider amount/currency mismatch; payment status unchanged.",
    }).eq("provider", "aslan").eq("provider_event_id", eventId);
    return response(202, { received: true, processed: false });
  }

  const statusMap: Record<string, string> = {
    "payment.succeeded": "paid",
    "payment.failed": "failed",
    "payment.expired": "cancelled",
    "payment.pending_cash": "pending",
  };
  const nextStatus = statusMap[eventType];
  const update: Record<string, unknown> = { status: nextStatus };
  if (eventType === "payment.succeeded") update.paid_at = new Date().toISOString();
  if (eventType === "payment.failed") update.failed_at = new Date().toISOString();
  if (eventType === "payment.expired") update.failed_at = new Date().toISOString();
  const providerPaymentId = data.transaction?.id || data.transactionId || data.id;
  if (typeof providerPaymentId === "string" && providerPaymentId !== paymentId) update.provider_payment_id = providerPaymentId;

  const { error: updateError } = await admin.from("payment_transactions").update(update)
    .eq("id", paymentId).in("status", ["created", "pending", "authorized"]);
  if (updateError) {
    await admin.from("payment_webhook_events").update({
      processing_status: "failed", processing_error: "Could not update payment ledger.",
    }).eq("provider", "aslan").eq("provider_event_id", eventId);
    return response(503, { error: "payment_ledger_update_failed" });
  }

  await admin.from("payment_webhook_events").update({
    processing_status: "processed", processed_at: new Date().toISOString(), processing_error: null,
  }).eq("provider", "aslan").eq("provider_event_id", eventId);
  return response(200, { received: true, processed: true });
});
