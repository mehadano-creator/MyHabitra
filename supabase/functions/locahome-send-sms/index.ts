
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const hookSecret = Deno.env.get("SEND_SMS_HOOK_SECRET") ?? "";
  const textbeeApiKey = Deno.env.get("TEXTBEE_API_KEY") ?? "";

  if (!hookSecret || !textbeeApiKey) {
    console.error("SMS gateway secrets are not configured.");
    return json({ error: "SMS gateway is not configured" }, 500);
  }

  const rawBody = await req.text();

  if (rawBody.length > 65536) {
    return json({ error: "Payload too large" }, 413);
  }

  let event: {
    user?: { phone?: string };
    sms?: { otp?: string };
  } | null = null;

  const headers = Object.fromEntries(req.headers.entries());

  const secrets = hookSecret
    .split("|")
    .map((value) => value.trim())
    .filter(Boolean);

  for (const configuredSecret of secrets) {
    const secret = configuredSecret.replace(/^v1,whsec_/, "");

    try {
      event = new Webhook(secret).verify(
        rawBody,
        headers
      ) as typeof event;

      if (event) break;
    } catch {
      // Try the next configured secret.
    }
  }

  if (!event) {
    return json({ error: "Invalid webhook signature" }, 401);
  }

  const phone = String(event.user?.phone ?? "");
  const otp = String(event.sms?.otp ?? "");

  if (!/^\+[1-9]\d{7,14}$/.test(phone) || !/^\d{6}$/.test(otp)) {
    return json({ error: "Invalid phone or OTP payload" }, 400);
  }

  try {
    const response = await fetch(
      "https://api.textbee.dev/api/v1/gateway/send-sms",
      {
        method: "POST",
        headers: {
          "x-api-key": textbeeApiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipients: [phone],
          deviceId: "6b2e4ac783e596f64575ff6e",
          message: `LocaHome verification code: ${otp}. Do not share this code.`,
        }),
      }
    );

    if (!response.ok) {
      console.error(
        "TextBee rejected the SMS request. HTTP status:",
        response.status
      );

      return json(
        { error: "SMS provider rejected the request" },
        502
      );
    }

    return json({});
  } catch (error) {
    console.error(
      "TextBee request failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return json(
      { error: "SMS provider is temporarily unavailable" },
      502
    );
  }
});
