import React from "react";

function copyFor(lang) {
  if (lang === "ar") return {
    title: "ملخص المداخيل", gross: "قيمة الحجوزات المقبولة والمكتملة",
    completed: "قيمة الإقامات المكتملة", upcoming: "قيمة الحجوزات القادمة",
    empty: "لا توجد حجوزات مالية بعد", summary: "ملخص الحجز", document: "هذا ملخص للحجز وليس فاتورة ضريبية أو إثباتاً للأداء.",
    booking: "رقم الحجز", property: "العقار", guest: "المستأجر", period: "فترة الإقامة",
    unit: "السعر للوحدة", total: "المجموع", status: "الحالة", print: "طباعة الملخص",
    created: "تاريخ إنشاء الملخص"
  };
  if (lang === "en") return {
    title: "Booking value overview", gross: "Accepted and completed booking value",
    completed: "Completed stays value", upcoming: "Upcoming stays value",
    empty: "No booking value to show yet", summary: "Booking summary", document: "This is a booking summary, not a tax invoice or proof of payment.",
    booking: "Booking ID", property: "Property", guest: "Guest", period: "Stay period",
    unit: "Unit price", total: "Total", status: "Status", print: "Print summary",
    created: "Summary generated"
  };
  return {
    title: "Vue financière des réservations", gross: "Valeur des réservations acceptées et terminées",
    completed: "Valeur des séjours terminés", upcoming: "Valeur des séjours à venir",
    empty: "Aucune réservation à afficher pour le moment", summary: "Récapitulatif de réservation",
    document: "Ce document est un récapitulatif de réservation, pas une facture fiscale ni une preuve de paiement.",
    booking: "Référence", property: "Logement", guest: "Locataire", period: "Période du séjour",
    unit: "Prix unitaire", total: "Total", status: "Statut", print: "Imprimer le récapitulatif",
    created: "Récapitulatif généré le"
  };
}

function money(value, currency, lang) {
  const amount = Number(value || 0);
  try {
    return new Intl.NumberFormat(({ ar: "ar-MA", fr: "fr-MA", en: "en-US" })[lang] || "fr-MA", {
      style: "currency", currency: currency || "MAD", maximumFractionDigits: 2
    }).format(amount);
  } catch {
    return amount.toFixed(2) + " " + (currency || "MAD");
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function OwnerEarningsPanel({ bookings = [], lang = "fr" }) {
  const copy = copyFor(lang);
  const eligible = bookings.filter((booking) => ["accepted", "completed"].includes(booking.status));
  const completed = eligible.filter((booking) => booking.status === "completed");
  const upcoming = eligible.filter((booking) => booking.status === "accepted");
  const currencies = [...new Set(eligible.map((booking) => booking.currency || "MAD"))];
  const totalFor = (rows, currency) => rows
    .filter((booking) => (booking.currency || "MAD") === currency)
    .reduce((sum, booking) => sum + Number(booking.total_price || 0), 0);
  const formatRows = (rows) => currencies.length
    ? currencies.map((currency) => <span key={currency}>{money(totalFor(rows, currency), currency, lang)}</span>)
    : <span>—</span>;

  return (
    <section className="lh-owner-finance" aria-label={copy.title}>
      <div className="lh-owner-finance-heading">
        <div><span className="lh-owner-finance-kicker">LocaHome · {copy.title}</span><h4>{copy.title}</h4></div>
        <span className="lh-owner-finance-note">{lang === "ar" ? "المبالغ إجمالية وليست أرباحاً صافية" : lang === "en" ? "Gross values, not net earnings" : "Montants bruts, pas des revenus nets"}</span>
      </div>
      {eligible.length === 0 ? <p className="lh-owner-finance-empty">{copy.empty}</p> : (
        <div className="lh-owner-finance-grid">
          <article className="lh-owner-finance-card is-total"><span>{copy.gross}</span><strong>{formatRows(eligible)}</strong></article>
          <article className="lh-owner-finance-card"><span>{copy.completed}</span><strong>{formatRows(completed)}</strong></article>
          <article className="lh-owner-finance-card"><span>{copy.upcoming}</span><strong>{formatRows(upcoming)}</strong></article>
        </div>
      )}
    </section>
  );
}

export function BookingSummaryButton({ booking, propertyTitle, lang = "fr", guestName = "" }) {
  const copy = copyFor(lang);
  function printSummary() {
    const currency = booking.currency || "MAD";
    const date = (value) => value ? escapeHtml(new Intl.DateTimeFormat(
      ({ ar: "ar-MA", fr: "fr-MA", en: "en-US" })[lang] || "fr-MA"
    ).format(new Date(value + "T12:00:00"))) : "—";
    const content = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(copy.summary)}</title><style>body{font:15px Arial,sans-serif;color:#172b38;margin:40px;line-height:1.6}.brand{font-weight:800;color:#101d2c;font-size:22px}.brand span{color:#31a987}h1{margin-top:34px;font-size:25px}.muted{color:#68777d;font-size:12px}.box{border:1px solid #dfe8e3;border-radius:14px;padding:20px;margin:20px 0}.row{display:flex;justify-content:space-between;gap:20px;padding:9px 0;border-bottom:1px solid #edf1ef}.total{font-size:20px;font-weight:800;color:#145c45}.notice{background:#f3f8f5;padding:14px;border-radius:10px;font-size:12px}@media print{body{margin:18mm}}</style></head><body><div class="brand">Loca<span>Home</span></div><h1>${escapeHtml(copy.summary)}</h1><p class="muted">${escapeHtml(copy.created)}: ${escapeHtml(new Date().toLocaleDateString())}</p><div class="box"><div class="row"><span>${escapeHtml(copy.booking)}</span><strong>${escapeHtml(booking.id)}</strong></div><div class="row"><span>${escapeHtml(copy.property)}</span><strong>${escapeHtml(propertyTitle || "—")}</strong></div><div class="row"><span>${escapeHtml(copy.guest)}</span><strong>${escapeHtml(guestName || "—")}</strong></div><div class="row"><span>${escapeHtml(copy.period)}</span><strong>${date(booking.check_in)} – ${date(booking.check_out)}</strong></div><div class="row"><span>${escapeHtml(copy.unit)}</span><strong>${escapeHtml(money(booking.unit_price, currency, lang))}</strong></div><div class="row total"><span>${escapeHtml(copy.total)}</span><strong>${escapeHtml(money(booking.total_price, currency, lang))}</strong></div><div class="row"><span>${escapeHtml(copy.status)}</span><strong>${escapeHtml(booking.status)}</strong></div></div><p class="notice">${escapeHtml(copy.document)}</p><script>window.onload=()=>window.print()</script></body></html>`;
    const popup = window.open("", "_blank", "noopener,noreferrer,width=760,height=800");
    if (!popup) return;
    popup.document.open();
    popup.document.write(content);
    popup.document.close();
  }
  return <button type="button" className="secondary lh-booking-summary-button" onClick={printSummary}>▤ {copy.print}</button>;
}
