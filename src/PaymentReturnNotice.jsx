import { useEffect, useState } from "react";

function copyFor(lang) {
  if (lang === "ar") return {
    checking: "كنتحققو من حالة الأداء مع مزود الخدمة…",
    paid: "تم تأكيد الأداء بنجاح.",
    pending: "توصلنا بالرجوع من صفحة الأداء. ما زلنا ننتظرو التأكيد النهائي.",
    failed: "الأداء لم يكتمل. يمكنك إعادة المحاولة من حجوزاتك.",
    error: "تعذر التحقق من حالة الأداء حالياً. حدّث الصفحة بعد قليل."
  };
  if (lang === "en") return {
    checking: "Checking payment status with the provider…",
    paid: "Payment confirmed successfully.",
    pending: "You returned from checkout. Final payment confirmation is still pending.",
    failed: "The payment was not completed. You can try again from your bookings.",
    error: "Payment status could not be verified yet. Refresh in a moment."
  };
  if (lang === "de") return {
    checking: "Zahlungsstatus wird beim Anbieter geprüft…",
    paid: "Die Zahlung wurde erfolgreich bestätigt.",
    pending: "Sie sind vom Zahlungsvorgang zurückgekehrt. Die endgültige Zahlungsbestätigung steht noch aus.",
    failed: "Die Zahlung wurde nicht abgeschlossen. Sie können es unter Ihren Buchungen erneut versuchen.",
    error: "Der Zahlungsstatus konnte noch nicht überprüft werden. Aktualisieren Sie die Seite in Kürze."
  };
  if (lang === "es") return {
    checking: "Comprobando el estado del pago con el proveedor…",
    paid: "El pago se ha confirmado correctamente.",
    pending: "Has vuelto del proceso de pago. La confirmación definitiva todavía está pendiente.",
    failed: "El pago no se ha completado. Puedes volver a intentarlo desde tus reservas.",
    error: "Todavía no se pudo verificar el estado del pago. Actualiza la página dentro de un momento."
  };
  if (lang === "it") return {
    checking: "Verifica dello stato del pagamento con il fornitore…",
    paid: "Pagamento confermato correttamente.",
    pending: "Sei tornato dalla procedura di pagamento. La conferma definitiva è ancora in attesa.",
    failed: "Il pagamento non è stato completato. Puoi riprovare dalle tue prenotazioni.",
    error: "Non è ancora stato possibile verificare lo stato del pagamento. Aggiorna tra poco."
  };
  return {
    checking: "Vérification du paiement auprès du prestataire…",
    paid: "Le paiement a été confirmé.",
    pending: "Vous êtes revenu du paiement. La confirmation finale est encore en attente.",
    failed: "Le paiement n’a pas été finalisé. Vous pouvez réessayer depuis vos réservations.",
    error: "Le statut du paiement n’a pas pu être vérifié. Actualisez dans un instant."
  };
}

export default function PaymentReturnNotice({ supabase, lang = "fr" }) {
  const [state, setState] = useState(null);
  const copy = copyFor(lang);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentMode = params.get("payment");
    const paymentId = params.get("payment_id");
    if (!["return", "cancelled"].includes(paymentMode) || !paymentId) return undefined;

    let active = true;
    setState("checking");

    async function verifyPayment() {
      try {
        const { data, error } = await supabase.functions.invoke("locahome-payment-status", {
          body: { paymentId }
        });
        if (error) throw error;
        const validStatuses = ["paid", "pending", "created", "failed", "cancelled", "partially_refunded", "refunded"];
        if (!data || !validStatuses.includes(data.status)) throw new Error("invalid_payment_status");
        if (active) {
          if (data.status === "paid" || data.status === "partially_refunded") setState("paid");
          else if (data.status === "failed" || data.status === "cancelled" || data.status === "refunded") setState("failed");
          else setState("pending");
        }
      } catch {
        if (active) setState("error");
      }
    }

    if (supabase) verifyPayment();
    else setState("error");
    return () => { active = false; };
  }, [supabase]);

  if (!state) return null;
  const message = state === "checking" ? copy.checking
    : state === "paid" ? copy.paid
    : state === "pending" ? copy.pending
    : state === "failed" ? copy.failed
    : copy.error;

  return (
    <div className={"lh-payment-return lh-payment-return-" + state} role="status" aria-live="polite">
      {message}
    </div>
  );
}
