import { useCallback, useEffect, useState } from "react";
import { hotelTranslations } from "./hotelTranslations.js";
import BookingPaymentButton from "./BookingPaymentButton.jsx";

function localDateString() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function HotelGuestBookings({ supabase, user, lang = "fr", compact = false }) {
  const t = hotelTranslations[lang] || hotelTranslations.fr;
  const isArabic = lang === "ar";
  const isEnglish = lang === "en";
  const [bookings, setBookings] = useState([]);
  const [reviewedIds, setReviewedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [ratings, setRatings] = useState({});
  const [comments, setComments] = useState({});

  const loadBookings = useCallback(async () => {
    if (!user?.id || !supabase) {
      setBookings([]);
      setReviewedIds([]);
      setError("");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      // Load reservations first. The optional hotel relation and review lookup
      // must never prevent the guest from seeing their actual bookings.
      let bookingResult = await supabase
        .from("hotel_bookings")
        .select("*, hotels(name, city, country)")
        .eq("guest_id", user.id)
        .order("created_at", { ascending: false });

      if (bookingResult.error) {
        const joinedError = bookingResult.error;
        // A missing/renamed PostgREST relationship should not hide bookings.
        bookingResult = await supabase
          .from("hotel_bookings")
          .select("*")
          .eq("guest_id", user.id)
          .order("created_at", { ascending: false });
        if (bookingResult.error) {
          throw new Error(bookingResult.error.message || joinedError.message);
        }
      }

      setBookings(bookingResult.data || []);

      // Reviews are supplementary. If this RPC is unavailable, keep the
      // reservations visible and simply disable the "already reviewed" hint.
      try {
        const reviewResult = await supabase.rpc("get_my_hotel_reviewed_booking_ids");
        if (reviewResult.error) throw reviewResult.error;
        setReviewedIds((reviewResult.data || []).map((review) => review.booking_id));
      } catch (reviewError) {
        console.warn("Hotel review status could not be loaded:", reviewError);
        setReviewedIds([]);
      }
    } catch (loadError) {
      setBookings([]);
      setError(loadError?.message || "Could not load your hotel reservations.");
    } finally {
      setLoading(false);
    }
  }, [supabase, user?.id]);

  useEffect(() => {
    loadBookings();
    if (!user?.id || !supabase) return undefined;
    const channel = supabase
      .channel(`locahome-hotel-guest-${user.id}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "hotel_bookings",
        filter: `guest_id=eq.${user.id}`
      }, () => loadBookings())
      .on("postgres_changes", {
        event: "*", schema: "public", table: "hotel_reviews",
        filter: `guest_id=eq.${user.id}`
      }, () => loadBookings())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadBookings, supabase, user?.id]);

  async function cancelBooking(id) {
    setBusyId(id);
    setError("");
    try {
      const { error: cancelError } = await supabase.rpc("cancel_hotel_booking", { p_booking_id: id });
      if (cancelError) throw cancelError;
      await loadBookings();
    } catch (err) {
      setError(err?.message || "Could not cancel hotel reservation.");
    } finally {
      setBusyId("");
    }
  }

  async function submitReview(bookingId) {
    setBusyId(bookingId);
    setError("");
    try {
      const { error: reviewError } = await supabase.rpc("submit_hotel_review", {
        p_booking_id: bookingId,
        p_rating: Number(ratings[bookingId] || 5),
        p_comment: comments[bookingId] || ""
      });
      if (reviewError) throw reviewError;
      await loadBookings();
    } catch (err) {
      setError(err?.message || "Could not submit your review.");
    } finally {
      setBusyId("");
    }
  }

  if (!user) return null;
  const guestCopy = {
    de: ["MEINE AUFENTHALTE", "Aktualisieren", "Bewerten Sie Ihren Aufenthalt", "Bewertung", "Ihr Kommentar (optional)", "Bewertung veröffentlichen", "Ihre Bewertung wurde veröffentlicht"],
    es: ["MIS ESTANCIAS", "Actualizar", "Valora tu estancia", "Valoración", "Tu comentario (opcional)", "Publicar valoración", "Tu valoración se ha publicado"],
    it: ["I MIEI SOGGIORNI", "Aggiorna", "Valuta il tuo soggiorno", "Valutazione", "Il tuo commento (facoltativo)", "Pubblica recensione", "La tua recensione è stata pubblicata"]
  };
  const copy = (ar, en, fr, index = -1) => {
    if (isArabic) return ar;
    if (isEnglish) return en;
    if (lang === "de" || lang === "es" || lang === "it") return index >= 0 ? guestCopy[lang][index] : en;
    return fr;
  };
  return (
    <section className={compact ? "hotel-guest-bookings is-compact" : "hotel-guest-bookings"} aria-labelledby="hotel-guest-bookings-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{copy("حجوزاتي", "MY STAYS", "MES SÉJOURS", 0)}</p>
          <h3 id="hotel-guest-bookings-title">{t.myHotelBookings || "My hotel reservations"}</h3>
        </div>
        <button type="button" className="secondary" onClick={loadBookings} disabled={loading}>
          {copy("تحديث", "Refresh", "Actualiser", 1)}
        </button>
      </div>
      {error && <p className="hotel-feedback error" role="alert">{error}</p>}
      {loading ? <p className="hotel-feedback" role="status">{t.loading || "Loading..."}</p> :
        bookings.length === 0 ? <p className="hotel-feedback">{t.noHotelBookings || "No hotel reservations yet."}</p> : (
          <div className="hotel-owner-bookings">
            {bookings.map((booking) => {
              const canReview = ["accepted", "checked_out"].includes(booking.status)
                && booking.check_out <= localDateString()
                && !reviewedIds.includes(booking.id);
              return (
                <article className="hotel-owner-booking" key={booking.id}>
                  <div>
                    <strong>{booking.hotels?.name || (t.hotelsNav || "Hotel")}</strong>
                    <p>{[booking.hotels?.city, booking.hotels?.country].filter(Boolean).join(", ")}</p>
                    <p>{booking.check_in} → {booking.check_out} · {booking.num_rooms} {t.rooms || "rooms"} · {booking.num_adults} {t.guests || "guests"}</p>
                    <small>{booking.total_price} {booking.currency} · {(t.bookingStatusLabels?.[booking.status] || booking.status)}</small>
                  </div>
                  {booking.status === "accepted" && (
                    <BookingPaymentButton
                      supabase={supabase}
                      bookingType="hotel"
                      bookingId={booking.id}
                      status={booking.status}
                      currency={booking.currency}
                      lang={lang}
                    />
                  )}
                  {(booking.status === "pending" || booking.status === "accepted") && (
                    <button type="button" className="secondary" disabled={busyId === booking.id} onClick={() => cancelBooking(booking.id)}>
                      {busyId === booking.id ? (t.processing || "Processing...") : (t.cancel || "Cancel")}
                    </button>
                  )}
                  {canReview && (
                    <form className="hotel-review-form" onSubmit={(event) => { event.preventDefault(); submitReview(booking.id); }}>
                      <strong>{copy("قيّم إقامتك", "Review your stay", "Évaluez votre séjour", 2)}</strong>
                      <label>
                        {copy("التقييم", "Rating", "Note", 3)}
                        <select value={ratings[booking.id] || "5"} onChange={(event) => setRatings((current) => ({ ...current, [booking.id]: event.target.value }))}>
                          <option value="5">★★★★★ · 5</option>
                          <option value="4">★★★★☆ · 4</option>
                          <option value="3">★★★☆☆ · 3</option>
                          <option value="2">★★☆☆☆ · 2</option>
                          <option value="1">★☆☆☆☆ · 1</option>
                        </select>
                      </label>
                      <label>
                        {copy("تعليقك (اختياري)", "Your comment (optional)", "Votre commentaire (facultatif)", 4)}
                        <textarea maxLength={2000} value={comments[booking.id] || ""} onChange={(event) => setComments((current) => ({ ...current, [booking.id]: event.target.value }))} />
                      </label>
                      <button type="submit" className="primary" disabled={busyId === booking.id}>
                        {busyId === booking.id ? (t.processing || "Processing...") : copy("نشر التقييم", "Publish review", "Publier l’avis", 5)}
                      </button>
                    </form>
                  )}
                  {reviewedIds.includes(booking.id) && <small className="hotel-review-submitted">{copy("تم نشر تقييمك", "Your review is published", "Votre avis est publié", 6)}</small>}
                </article>
              );
            })}
          </div>
        )}
    </section>
  );
}
