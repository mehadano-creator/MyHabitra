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

function validReturnUrl(value: string, appUrl: string) {
  try {
    const url = new URL(value);
    const app = new URL(appUrl);
    return url.protocol === "https:" && url.origin === app.origin;
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const aslanKey = Deno.env.get("ASLAN_API_SECRET");
  const appUrl = Deno.env.get("LOCAHOME_APP_URL") || "https://applocahome.mehadano.workers.dev";
  const mode = Deno.env.get("ASLAN_MODE") || "test";
  const marketplaceEnabled = Deno.env.get("ASLAN_MARKETPLACE_ENABLED") === "true";

  if (!supabaseUrl || !anonKey || !serviceKey) return reply(503, { error: "payment_service_not_configured" });
  if (!aslanKey || !marketplaceEnabled) return reply(503, { error: "aslan_marketplace_onboarding_required" });
  if (!aslanKey.startsWith(mode === "live" ? "sk_live_" : "sk_test_")) {
    return reply(503, { error: "aslan_key_mode_mismatch" });
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401, { error: "authentication_required" });

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser();
  const user = authData?.user;
  if (authError || !user) return reply(401, { error: "invalid_session" });

  let input: { bookingType?: string; bookingId?: string };
  try {
    input = await req.json();
  } catch {
    return reply(400, { error: "invalid_json" });
  }
  const bookingType = input.bookingType;
  const bookingId = input.bookingId;
  if (!["rental", "hotel"].includes(String(bookingType)) || typeof bookingId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)) {
    return reply(400, { error: "invalid_booking_reference" });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let booking: Record<string, any> | null = null;
  let hostId: string | null = null;
  let bookingTitle = "LocaHome reservation";
  if (bookingType === "rental") {
    const { data, error } = await admin.from("rental_bookings")
      .select("id,property_id,tenant_id,check_in,check_out,rental_period,total_price,currency,status,properties!inner(id,title,owner_id,moderation_status)")
      .eq("id", bookingId).maybeSingle();
    if (error || !data) return reply(404, { error: "booking_not_found" });
    if (data.tenant_id !== user.id) return reply(403, { error: "booking_access_denied" });
    if (data.status !== "accepted") return reply(409, { error: "booking_must_be_accepted_before_payment" });
    if (data.properties?.moderation_status !== "published") return reply(409, { error: "listing_not_available_for_payment" });
    booking = data;
    hostId = data.properties?.owner_id || null;
    bookingTitle = data.properties?.title || bookingTitle;
  } else {
    const { data, error } = await admin.from("hotel_bookings")
      .select("id,hotel_id,guest_id,check_in,check_out,num_rooms,total_price,currency,status,hotels!inner(id,name,owner_id,verification_status)")
      .eq("id", bookingId).maybeSingle();
    if (error || !data) return reply(404, { error: "booking_not_found" });
    if (data.guest_id !== user.id) return reply(403, { error: "booking_access_denied" });
    if (data.status !== "accepted") return reply(409, { error: "booking_must_be_accepted_before_payment" });
    if (data.hotels?.verification_status !== "verified") return reply(409, { error: "hotel_must_be_verified" });
    booking = data;
    hostId = data.hotels?.owner_id || null;
    bookingTitle = data.hotels?.name || "Hotel reservation";
  }

  if (!booking || !hostId) return reply(409, { error: "host_account_unavailable" });
  if (booking.currency !== "MAD") return reply(409, { error: "unsupported_currency_for_aslan_morocco" });

  const { data: hostAccount, error: hostAccountError } = await admin.from("host_payment_accounts")
    .select("external_account_id,onboarding_status,payouts_enabled")
    .eq("user_id", hostId).eq("provider", "aslan").eq("country_code", "MA").eq("currency", "MAD")
    .maybeSingle();
  if (hostAccountError || !hostAccount?.external_account_id ||
      hostAccount.onboarding_status !== "verified" || hostAccount.payouts_enabled !== true) {
    return reply(409, { error: "host_payment_onboarding_incomplete" });
  }

  const now = new Date();
  const { data: rules, error: ruleError } = await admin.from("platform_commission_rules")
    .select("commission_bps,fixed_fee_minor,starts_at,ends_at")
    .eq("country_code", "MA").eq("booking_type", bookingType).eq("currency", "MAD")
    .eq("is_active", true).order("starts_at", { ascending: false }).limit(10);
  if (ruleError) return reply(503, { error: "commission_configuration_unavailable" });
  const rule = (rules || []).find((item: any) =>
    new Date(item.starts_at) <= now && (!item.ends_at || new Date(item.ends_at) > now)
  );
  if (!rule) return reply(409, { error: "commission_rule_not_approved" });
  if (Number(rule.fixed_fee_minor || 0) !== 0) {
    return reply(409, { error: "provider_fixed_fee_split_requires_confirmation" });
  }

  const amountMinor = Math.round(Number(booking.total_price) * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 100 || amountMinor > 100000000) {
    return reply(400, { error: "booking_amount_out_of_provider_range" });
  }
  const commissionBps = Number(rule.commission_bps);
  const platformFeeMinor = Math.round(amountMinor * commissionBps / 10000);
  const hostNetMinor = amountMinor - platformFeeMinor;
  if (!Number.isSafeInteger(platformFeeMinor) || hostNetMinor <= 0) {
    return reply(409, { error: "invalid_commission_split" });
  }

  const providerCommissionBps = Number(Deno.env.get("ASLAN_DEFAULT_COMMISSION_BPS"));
  if (!Number.isInteger(providerCommissionBps) || providerCommissionBps !== commissionBps) {
    return reply(409, { error: "aslan_provider_commission_must_match_platform_rule" });
  }

  const { data: existing, error: existingError } = await admin.from("payment_transactions")
    .select("id,status,checkout_url,provider_session_id,amount_minor")
    .eq("booking_type", bookingType)
    .eq(bookingType === "rental" ? "rental_booking_id" : "hotel_booking_id", bookingId)
    .in("status", ["created", "pending", "authorized", "paid", "partially_refunded"])
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (existingError) return reply(503, { error: "payment_record_lookup_failed" });
  if (existing?.status === "paid" || existing?.status === "partially_refunded") {
    return reply(409, { error: "booking_already_paid" });
  }
  if (existing?.checkout_url && existing?.status === "pending") {
    return reply(200, { checkoutUrl: existing.checkout_url, paymentId: existing.id, reused: true });
  }

  const [{ data: payerAuth }, { data: hostAuth }, { data: payerProfile }, { data: hostProfile }] = await Promise.all([
    admin.auth.admin.getUserById(user.id),
    admin.auth.admin.getUserById(hostId),
    admin.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle(),
    admin.from("profiles").select("full_name").eq("id", hostId).maybeSingle(),
  ]);
  const payerEmail = payerAuth?.user?.email;
  const hostEmail = hostAuth?.user?.email;
  if (!payerEmail || !hostEmail) return reply(409, { error: "verified_contact_email_required" });

  let payment = existing;
  if (!payment) {
    const idempotencyKey = `locahome_${bookingType}_${bookingId}_${crypto.randomUUID()}`;
    const insertPayload: Record<string, unknown> = {
      booking_type: bookingType,
      payer_id: user.id,
      payee_id: hostId,
      provider: "aslan",
      idempotency_key: idempotencyKey,
      status: "created",
      currency: "MAD",
      amount_minor: amountMinor,
      commission_bps: commissionBps,
      platform_fee_minor: platformFeeMinor,
      host_net_minor: hostNetMinor,
      metadata: { bookingTitle, market: "MA", integration: "aslan_marketplace" },
    };
    if (bookingType === "rental") insertPayload.rental_booking_id = bookingId;
    else insertPayload.hotel_booking_id = bookingId;
    const { data, error } = await admin.from("payment_transactions").insert(insertPayload).select("id,status").single();
    if (error || !data) return reply(409, { error: "payment_attempt_already_exists_or_could_not_be_created" });
    payment = data;
  }

  const baseUrl = mode === "live"
    ? "https://api.aslanpay.ma/pay/api/v1"
    : "https://staging-api.aslanpay.ma/pay/api/v1";
  const appOrigin = new URL(appUrl).origin;
  const successUrl = new URL("/?payment=return", appOrigin);
  successUrl.searchParams.set("payment_id", payment.id);
  const cancelUrl = new URL("/?payment=cancelled", appOrigin);
  cancelUrl.searchParams.set("payment_id", payment.id);

  const payload = {
    amount: amountMinor,
    currency: "MAD",
    successUrl: successUrl.toString(),
    cancelUrl: cancelUrl.toString(),
    paymentMethods: ["card"],
    customer: {
      email: payerEmail,
      name: payerProfile?.full_name || user.email || "LocaHome guest",
      ...(payerProfile?.phone ? { phone: payerProfile.phone } : {}),
    },
    sellers: [{
      id: hostAccount.external_account_id,
      name: hostProfile?.full_name || "LocaHome host",
      email: hostEmail,
    }],
    lineItems: [{
      name: bookingTitle.slice(0, 120),
      quantity: 1,
      unitPrice: amountMinor,
      sellerId: hostAccount.external_account_id,
    }],
    metadata: {
      locahomePaymentId: payment.id,
      locahomeBookingId: bookingId,
      locahomeBookingType: bookingType,
    },
  };

  const providerResponse = await fetch(`${baseUrl}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${aslanKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `locahome_payment_${payment.id}`,
    },
    body: JSON.stringify(payload),
  });
  const providerBody = await providerResponse.json().catch(() => ({}));
  if (!providerResponse.ok || typeof providerBody.url !== "string" || typeof providerBody.id !== "string") {
    await admin.from("payment_transactions").update({
      status: "failed",
      failed_at: new Date().toISOString(),
      metadata: { bookingTitle, market: "MA", integration: "aslan_marketplace", providerErrorCode: providerBody.code || "checkout_creation_failed" },
    }).eq("id", payment.id).eq("status", "created");
    return reply(502, { error: "payment_provider_checkout_failed" });
  }

  let checkoutUrl: URL;
  try { checkoutUrl = new URL(providerBody.url); } catch { return reply(502, { error: "invalid_provider_checkout_url" }); }
  if (checkoutUrl.protocol !== "https:" || !checkoutUrl.hostname.endsWith(".aslan.ma")) {
    return reply(502, { error: "untrusted_provider_checkout_url" });
  }

  const { error: saveError } = await admin.from("payment_transactions").update({
    provider_session_id: providerBody.id,
    checkout_url: providerBody.url,
    status: "pending",
    expires_at: providerBody.expiresAt || null,
    metadata: {
      bookingTitle,
      market: "MA",
      integration: "aslan_marketplace",
      providerSessionStatus: providerBody.status || "open",
    },
  }).eq("id", payment.id);
  if (saveError) return reply(503, { error: "checkout_created_but_local_save_failed" });

  return reply(200, { checkoutUrl: providerBody.url, paymentId: payment.id, expiresAt: providerBody.expiresAt || null });
});
