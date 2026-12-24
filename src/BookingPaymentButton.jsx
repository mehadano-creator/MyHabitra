import { useState } from "react";

function copyFor(lang) {
  if (lang === "ar") return {
    pay: "أداء الحجز", busy: "جارٍ تحضير الأداء…",
    unavailable: "الأداء الإلكتروني غير متاح حالياً. يرجى المحاولة لاحقاً.",
    host: "المالك لم يكمل بعد إعداد حساب الأداء.",
    setup: "إعداد الأداء ما زال قيد التأكيد مع مزود الخدمة.",
    currency: "الأداء عبر هذه البوابة متاح حالياً بالدرهم المغربي فقط.",
    generic: "تعذر بدء عملية الأداء. حاول مرة أخرى أو تواصل مع الدعم."
  };
  if (lang === "en") return {
    pay: "Pay for booking", busy: "Preparing checkout…",
    unavailable: "Online payments are not active yet. Please try again later.",
    host: "The host has not completed payment onboarding yet.",
    setup: "Payment setup is awaiting confirmation from the provider.",
    currency: "This payment provider currently supports Moroccan dirhams only.",
    generic: "Could not start checkout. Please try again or contact support."
  };
  if (lang === "de") return {
    pay: "Buchung bezahlen", busy: "Zahlung wird vorbereitet…",
    unavailable: "Onlinezahlungen sind noch nicht aktiviert. Bitte versuchen Sie es später erneut.",
    host: "Der Gastgeber hat die Einrichtung seines Zahlungskontos noch nicht abgeschlossen.",
    setup: "Die Zahlungseinrichtung wartet auf die Bestätigung des Anbieters.",
    currency: "Dieser Zahlungsanbieter unterstützt derzeit nur marokkanische Dirham.",
    generic: "Der Zahlungsvorgang konnte nicht gestartet werden. Versuchen Sie es erneut oder kontaktieren Sie den Support."
  };
  if (lang === "es") return {
    pay: "Pagar la reserva", busy: "Preparando el pago…",
    unavailable: "Los pagos en línea todavía no están activos. Inténtalo de nuevo más tarde.",
    host: "El anfitrión todavía no ha completado la configuración de su cuenta de pagos.",
    setup: "La configuración del pago está pendiente de confirmación por parte del proveedor.",
    currency: "Este proveedor de pagos solo admite actualmente dírhams marroquíes.",
    generic: "No se pudo iniciar el pago. Inténtalo de nuevo o contacta con soporte."
  };
  if (lang === "it") return {
    pay: "Paga la prenotazione", busy: "Preparazione del pagamento…",
    unavailable: "I pagamenti online non sono ancora attivi. Riprova più tardi.",
    host: "L’host non ha ancora completato la configurazione del proprio account di pagamento.",
    setup: "La configurazione del pagamento è in attesa di conferma da parte del fornitore.",
    currency: "Questo fornitore di pagamento supporta attualmente solo i dirham marocchini.",
    generic: "Impossibile avviare il pagamento. Riprova o contatta l’assistenza."
  };
  return {
    pay: "Payer la réservation", busy: "Préparation du paiement…",
    unavailable: "Le paiement en ligne n’est pas encore activé. Réessayez plus tard.",
    host: "Le propriétaire n’a pas encore terminé son inscription au paiement.",
    setup: "La configuration du paiement attend la confirmation du prestataire.",
    currency: "Ce moyen de paiement prend actuellement en charge uniquement le dirham marocain.",
    generic: "Impossible de démarrer le paiement. Réessayez ou contactez l’assistance."
  };
}

function messageFor(code, copy) {
  if (code === "aslan_marketplace_onboarding_required" || code === "payment_service_not_configured") return copy.unavailable;
  if (code === "host_payment_onboarding_incomplete") return copy.host;
  if (code === "commission_rule_not_approved" || code === "aslan_provider_commission_must_match_platform_rule") return copy.setup;
  return copy.generic;
}

export default function BookingPaymentButton({ supabase, bookingType, bookingId, status, currency, lang = "fr" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = copyFor(lang);

  if (status !== "accepted") return null;

  async function startCheckout() {
    if (!supabase || busy) return;
    if (currency !== "MAD") {
      setError(copy.currency);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("locahome-aslan-checkout", {
        body: { bookingType, bookingId }
      });
      if (invokeError) throw invokeError;
      if (data && data.error) throw new Error(data.error);
      const checkout = new URL(data && data.checkoutUrl ? data.checkoutUrl : "");
      if (checkout.protocol !== "https:" || !checkout.hostname.endsWith(".aslan.ma")) {
        throw new Error("untrusted_checkout_url");
      }
      window.location.assign(checkout.toString());
    } catch (err) {
      const code = err && err.message ? err.message : "";
      setError(messageFor(code, copy));
      setBusy(false);
    }
  }

  return (
    <div className="lh-payment-action">
      <button className="primary" type="button" onClick={startCheckout} disabled={busy || !supabase}>
        {busy ? copy.busy : copy.pay}
      </button>
      {error && <p className="availability-error" role="alert">{error}</p>}
    </div>
  );
}
