import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type EmailEvent = {
  id: string;
  event_type: string;
  recipient_user_id: string;
  payload: {
    property_title?: string;
    check_in?: string;
    check_out?: string;
    total_price?: number;
    currency?: string;
    verification_type?: string;
  };
  attempts: number;
};

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const resendApiKey = Deno.env.get("RESEND_API_KEY");
const fromAddress = Deno.env.get("EMAIL_FROM_ADDRESS");

const responseHeaders = { "content-type": "application/json; charset=utf-8" };

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

function formatEmail(event: EmailEvent) {
  const listing = event.payload.property_title || "votre réservation";
  const dates = event.payload.check_in && event.payload.check_out
    ? `\nDates : ${event.payload.check_in} – ${event.payload.check_out}`
    : "";
  const total = event.payload.total_price && event.payload.currency
    ? `\nTotal estimé : ${event.payload.total_price} ${event.payload.currency}`
    : "";

  const content: Record<string, { subject: string; text: string }> = {
    booking_request: {
      subject: "Nouvelle demande de réservation — LocaHome",
      text: `Vous avez reçu une demande pour ${listing}.${dates}${total}\n\nConnectez-vous à LocaHome pour consulter et gérer cette demande.`
    },
    booking_accepted: {
      subject: "Votre réservation a été acceptée — LocaHome",
      text: `Votre réservation pour ${listing} a été acceptée.${dates}${total}\n\nConnectez-vous à LocaHome pour consulter les détails.`
    },
    booking_rejected: {
      subject: "Mise à jour de votre demande — LocaHome",
      text: `Votre demande pour ${listing} n’a pas été acceptée.${dates}\n\nConnectez-vous à LocaHome pour consulter vos réservations.`
    },
    booking_cancelled: {
      subject: "Une réservation a été annulée — LocaHome",
      text: `La réservation pour ${listing} a été annulée.${dates}\n\nConnectez-vous à LocaHome pour consulter les détails.`
    },
    booking_completed: {
      subject: "Votre séjour est terminé — LocaHome",
      text: `Votre séjour pour ${listing} est terminé.${dates}\n\nVous pouvez partager votre expérience depuis votre espace LocaHome.`
    },
    verification_approved: {
      subject: "Votre demande de vérification est approuvée — LocaHome",
      text: "Votre demande de vérification a été approuvée. Connectez-vous à LocaHome pour consulter votre compte."
    },
    verification_rejected: {
      subject: "Mise à jour de votre vérification — LocaHome",
      text: "Votre demande de vérification n’a pas été approuvée. Connectez-vous à LocaHome pour consulter son statut et les informations disponibles."
    },
    account_suspended: {
      subject: "Mise à jour de votre compte — LocaHome",
      text: "Certaines actions de marketplace de votre compte sont temporairement suspendues. Connectez-vous à LocaHome ou contactez l’assistance pour en savoir plus."
    },
    account_reactivated: {
      subject: "Votre compte LocaHome est réactivé",
      text: "Les actions de marketplace de votre compte sont de nouveau disponibles."
    }
  };

  return content[event.event_type] || null;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed" });
  }
  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !fromAddress) {
    return jsonResponse(500, {
      error: "Email dispatcher secrets are not configured"
    });
  }

  const authorization = request.headers.get("authorization") || "";
  if (authorization !== `Bearer ${serviceRoleKey}`) {
    return jsonResponse(401, { error: "Unauthorized" });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: events, error: claimError } = await supabase.rpc(
    "claim_marketplace_email_batch",
    { p_limit: 25 }
  );
  if (claimError) {
    return jsonResponse(500, { error: `Could not claim email events: ${claimError.message}` });
  }

  let sent = 0;
  let failed = 0;
  for (const event of (events || []) as EmailEvent[]) {
    let deliveryError: string | null = null;
    try {
      const email = formatEmail(event);
      if (!email) throw new Error(`Unsupported email event: ${event.event_type}`);

      const { data: userResult, error: userError } = await supabase.auth.admin
        .getUserById(event.recipient_user_id);
      if (userError) throw userError;
      const recipient = userResult.user?.email;
      if (!recipient) throw new Error("The recipient account has no email address");

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${resendApiKey}`,
          "content-type": "application/json",
          "idempotency-key": event.id
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipient],
          subject: email.subject,
          text: email.text
        })
      });
      if (!response.ok) {
        throw new Error(`Email provider returned ${response.status}`);
      }

      const { error: completionError } = await supabase.rpc(
        "complete_marketplace_email",
        { p_id: event.id, p_succeeded: true, p_error: null }
      );
      if (completionError) throw completionError;
      sent += 1;
    } catch (error) {
      deliveryError = error instanceof Error ? error.message : String(error);
      const { error: completionError } = await supabase.rpc(
        "complete_marketplace_email",
        {
          p_id: event.id,
          p_succeeded: false,
          p_error: deliveryError.slice(0, 1000)
        }
      );
      if (completionError) {
        deliveryError += `; could not record retry: ${completionError.message}`;
      }
      failed += 1;
      console.error("LocaHome email delivery failed", {
        eventId: event.id,
        eventType: event.event_type,
        error: deliveryError
      });
    }
  }

  return jsonResponse(200, { claimed: events?.length || 0, sent, failed });
});
