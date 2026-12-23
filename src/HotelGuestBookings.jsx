import { useEffect, useState } from "react";
import { hotelTranslations } from "./hotelTranslations.js";

export default function HotelGuestBookings({ supabase, user, lang = "fr", compact = false }) {
  const t = hotelTranslations[lang] || hotelTranslations.fr;
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  async function loadBookings() {
    if (!user || !supabase) {
      setBookings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from("hotel_bookings")
      .select("*, hotels(name, city, country)")
      .eq("guest_id", user.id)
      .order("created_at", { ascending: false });
    if (loadError) setError(loadError.message);
    else {
      setBookings(data || []);
      setError("");
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    async function run() {
      if (!user || !supabase) {
        if (active) { setBookings([]); setLoading(false); }
        return;
      }
      const { data, error: loadError } = await supabase
        .from("hotel_bookings")
        .select("*, hotels(name, city, country)")
        .eq("guest_id", user.id)
        .order("created_at", { ascending: false });
      if (!active) return;
      if (loadError) setError(loadError.message);
      else { setBookings(data || []); setError(""); }
      setLoading(false);
    }
    run();
    return () => { active = false; };
  }, [supabase, user?.id]);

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

  if (!user) return null;
  return (
    <section className={compact ? "hotel-guest-bookings is-compact" : "hotel-guest-bookings"} aria-labelledby="hotel-guest-bookings-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{lang === "ar" ? "حجوزاتي" : lang === "en" ? "MY STAYS" : "MES SÉJOURS"}</p>
          <h3 id="hotel-guest-bookings-title">{t.myHotelBookings || "My hotel reservations"}</h3>
        </div>
        <button type="button" className="secondary" onClick={loadBookings} disabled={loading}>
          {lang === "ar" ? "تحديث" : lang === "en" ? "Refresh" : "Actualiser"}
        </button>
      </div>
      {error && <p className="hotel-feedback error" role="alert">{error}</p>}
      {loading ? <p className="hotel-feedback" role="status">{t.loading || "Loading..."}</p> :
        bookings.length === 0 ? <p className="hotel-feedback">{t.noHotelBookings || "No hotel reservations yet."}</p> : (
          <div className="hotel-owner-bookings">
            {bookings.map((booking) => (
              <article className="hotel-owner-booking" key={booking.id}>
                <div>
                  <strong>{booking.hotels?.name || (t.hotelsNav || "Hotel")}</strong>
                  <p>{[booking.hotels?.city, booking.hotels?.country].filter(Boolean).join(", ")}</p>
                  <p>{booking.check_in} → {booking.check_out} · {booking.num_rooms} {t.rooms || "rooms"} · {booking.num_adults} {t.guests || "guests"}</p>
                  <small>{booking.total_price} {booking.currency} · {(t.bookingStatusLabels?.[booking.status] || booking.status)}</small>
                </div>
                {(booking.status === "pending" || booking.status === "accepted") && (
                  <button type="button" className="secondary" disabled={busyId === booking.id} onClick={() => cancelBooking(booking.id)}>
                    {busyId === booking.id ? (t.processing || "Processing...") : (t.cancel || "Cancel")}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
    </section>
  );
}
