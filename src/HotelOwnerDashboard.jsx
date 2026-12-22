import { useEffect, useState } from "react";
import { hotelTranslations } from "./hotelTranslations.js";

const emptyHotel = {
  name: "", description: "", address: "", city: "", country: "Morocco",
  currency: "MAD", category: "hotel", room_management_mode: "room_types",
  booking_mode: "request_to_book"
};

const emptyRoom = { name: "", description: "", capacity: "2", beds: "1", price_per_night: "", total_rooms: "1" };
const emptyIndividualRoom = { room_number: "", description: "", capacity: "2", beds: "1", price_per_night: "" };

export default function HotelOwnerDashboard({ supabase, user, lang = "fr", baseT = {} }) {
  const t = { ...(hotelTranslations[lang] || hotelTranslations.fr), ...baseT };
  const [hotel, setHotel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hotelDraft, setHotelDraft] = useState(emptyHotel);
  const [roomDraft, setRoomDraft] = useState(emptyRoom);
  const [individualRoomDraft, setIndividualRoomDraft] = useState(emptyIndividualRoom);
  const [bookings, setBookings] = useState([]);
  const [bookingBusyId, setBookingBusyId] = useState("");

  async function refreshHotel() {
    if (!user || !supabase) {
      setHotel(null);
      setBookings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from("hotels")
      .select("*, hotel_room_types(*), hotel_rooms(*)")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (loadError) {
      setError(loadError.message);
      setHotel(null);
    } else {
      setHotel(data || null);
      setError("");
    }
    setLoading(false);
  }

  async function refreshBookings(hotelId) {
    if (!hotelId) return;
    const { data, error: bookingError } = await supabase
      .from("hotel_bookings")
      .select("*")
      .eq("hotel_id", hotelId)
      .order("created_at", { ascending: false });
    if (bookingError) setError(bookingError.message);
    else setBookings(data || []);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user || !supabase) {
        if (active) {
          setHotel(null);
          setBookings([]);
          setLoading(false);
        }
        return;
      }
      if (active) setLoading(true);
      const { data, error: loadError } = await supabase
        .from("hotels")
        .select("*, hotel_room_types(*), hotel_rooms(*)")
        .eq("owner_id", user.id)
        .maybeSingle();
      if (!active) return;
      if (loadError) {
        setError(loadError.message);
        setHotel(null);
      } else {
        setHotel(data || null);
        setError("");
        if (data) {
          const { data: bookingRows, error: bookingError } = await supabase
            .from("hotel_bookings")
            .select("*")
            .eq("hotel_id", data.id)
            .order("created_at", { ascending: false });
          if (!active) return;
          if (bookingError) setError(bookingError.message);
          else setBookings(bookingRows || []);
        } else setBookings([]);
      }
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [supabase, user?.id]);

  async function createHotel(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!user || !supabase) return;
    setSaving(true);
    try {
      const { error: insertError } = await supabase.from("hotels").insert({
        ...hotelDraft,
        owner_id: user.id,
        name: hotelDraft.name.trim(),
        address: hotelDraft.address.trim(),
        city: hotelDraft.city.trim(),
        country: hotelDraft.country.trim() || "Morocco"
      });
      if (insertError) throw insertError;
      setNotice(t.hotelCreatedPending || "Hotel submitted for verification.");
      setHotelDraft(emptyHotel);
      await refreshHotel();
    } catch (err) {
      setError(err?.message || "Could not create hotel.");
    } finally {
      setSaving(false);
    }
  }

  async function createRoomType(event) {
    event.preventDefault();
    if (!hotel) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: insertError } = await supabase.from("hotel_room_types").insert({
        hotel_id: hotel.id,
        name: roomDraft.name.trim(),
        description: roomDraft.description.trim() || null,
        capacity: Number(roomDraft.capacity),
        beds: Number(roomDraft.beds),
        price_per_night: Number(roomDraft.price_per_night),
        currency: hotel.currency,
        total_rooms: Number(roomDraft.total_rooms)
      });
      if (insertError) throw insertError;
      setNotice(t.roomSaved || "Room type saved.");
      setRoomDraft(emptyRoom);
      await refreshHotel();
    } catch (err) {
      setError(err?.message || "Could not save room type.");
    } finally {
      setSaving(false);
    }
  }

  async function createIndividualRoom(event) {
    event.preventDefault();
    if (!hotel) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: insertError } = await supabase.from("hotel_rooms").insert({
        hotel_id: hotel.id,
        room_number: individualRoomDraft.room_number.trim(),
        description: individualRoomDraft.description.trim() || null,
        capacity: Number(individualRoomDraft.capacity),
        beds: Number(individualRoomDraft.beds),
        price_per_night: Number(individualRoomDraft.price_per_night),
        currency: hotel.currency,
        status: "available"
      });
      if (insertError) throw insertError;
      setNotice(t.roomSaved || "Room saved.");
      setIndividualRoomDraft(emptyIndividualRoom);
      await refreshHotel();
    } catch (err) {
      setError(err?.message || "Could not save room.");
    } finally {
      setSaving(false);
    }
  }

  async function updateBooking(bookingId, action) {
    setBookingBusyId(bookingId);
    setError("");
    setNotice("");
    try {
      const { error: actionError } = action === "cancel"
        ? await supabase.rpc("cancel_hotel_booking", { p_booking_id: bookingId })
        : await supabase.rpc("respond_to_hotel_booking", { p_booking_id: bookingId, p_decision: action });
      if (actionError) throw actionError;
      setNotice(t.bookingUpdated || "Booking updated.");
      await refreshBookings(hotel.id);
    } catch (err) {
      setError(err?.message || "Could not update booking.");
    } finally {
      setBookingBusyId("");
    }
  }

  if (!user) return null;

  return (
    <section className="hotel-owner-dashboard" id="hotel-owner-dashboard">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t.hotelDashboard || "Hotel management"}</p>
          <h2>{t.hotelOwnerPathwayTitle || "Manage my hotel"}</h2>
        </div>
      </div>
      {loading && <p>{t.loading || "Loading..."}</p>}
      {error && <p className="hotel-feedback error" role="alert">{error}</p>}
      {notice && <p className="hotel-feedback success" role="status">{notice}</p>}

      {!loading && !hotel && (
        <form className="hotel-owner-form" onSubmit={createHotel}>
          <h3>{t.createHotelProfile || "Create your hotel profile"}</h3>
          <label>{t.name || "Hotel name"}<input required value={hotelDraft.name} onChange={(e) => setHotelDraft({ ...hotelDraft, name: e.target.value })} /></label>
          <label>{t.description || "Description"}<textarea value={hotelDraft.description} onChange={(e) => setHotelDraft({ ...hotelDraft, description: e.target.value })} /></label>
          <label>{t.address || "Address"}<input required value={hotelDraft.address} onChange={(e) => setHotelDraft({ ...hotelDraft, address: e.target.value })} /></label>
          <div className="hotel-owner-grid">
            <label>{t.city || "City"}<input required value={hotelDraft.city} onChange={(e) => setHotelDraft({ ...hotelDraft, city: e.target.value })} /></label>
            <label>{t.country || "Country"}<input required value={hotelDraft.country} onChange={(e) => setHotelDraft({ ...hotelDraft, country: e.target.value })} /></label>
            <label>{t.currency || "Currency"}<select value={hotelDraft.currency} onChange={(e) => setHotelDraft({ ...hotelDraft, currency: e.target.value })}><option value="MAD">MAD</option><option value="EUR">EUR</option></select></label>
            <label>{t.hotelCategory || "Category"}<select value={hotelDraft.category} onChange={(e) => setHotelDraft({ ...hotelDraft, category: e.target.value })}><option value="hotel">Hotel</option><option value="riad">Riad</option><option value="guesthouse">Guest house</option><option value="resort">Resort</option><option value="boutique_hotel">Boutique hotel</option><option value="serviced_apartment">Serviced apartment</option></select></label>
            <label>{t.roomManagementMode || "Room management"}<select value={hotelDraft.room_management_mode} onChange={(e) => setHotelDraft({ ...hotelDraft, room_management_mode: e.target.value })}><option value="room_types">{t.roomTypes || "Room types"}</option><option value="individual_rooms">{t.individualRooms || "Individual rooms"}</option></select></label>
            <label>{t.bookingMode || "Booking mode"}<select value={hotelDraft.booking_mode} onChange={(e) => setHotelDraft({ ...hotelDraft, booking_mode: e.target.value })}><option value="request_to_book">{t.requestToBook || "Request to book"}</option><option value="instant">{t.instantBooking || "Instant booking"}</option><option value="both">{t.bothBookingModes || "Both"}</option></select></label>
          </div>
          <button className="primary" type="submit" disabled={saving}>{saving ? (t.processing || "Saving...") : (t.createHotel || "Submit hotel")}</button>
        </form>
      )}

      {!loading && hotel && (
        <>
          <div className="hotel-owner-summary">
            <div><h3>{hotel.name}</h3><p>{hotel.city}, {hotel.country} · {hotel.currency}</p></div>
            <span className={"hotel-status " + hotel.verification_status}>{hotel.verification_status}</span>
          </div>
          {hotel.verification_status !== "verified" && (
            <p className="hotel-feedback">{t.hotelVerificationPending || "Your hotel is waiting for platform verification. It will appear publicly after approval."}</p>
          )}

          {hotel.room_management_mode === "room_types" ? (
            <form className="hotel-owner-form" onSubmit={createRoomType}>
              <h3>{t.addRoomType || "Add a room type"}</h3>
              <div className="hotel-owner-grid">
                <label>{t.name || "Name"}<input required value={roomDraft.name} onChange={(e) => setRoomDraft({ ...roomDraft, name: e.target.value })} /></label>
                <label>{t.capacity || "Capacity"}<input type="number" min="1" required value={roomDraft.capacity} onChange={(e) => setRoomDraft({ ...roomDraft, capacity: e.target.value })} /></label>
                <label>{t.beds || "Beds"}<input type="number" min="1" required value={roomDraft.beds} onChange={(e) => setRoomDraft({ ...roomDraft, beds: e.target.value })} /></label>
                <label>{t.pricePerNight || "Price per night"} ({hotel.currency})<input type="number" min="1" step="0.01" required value={roomDraft.price_per_night} onChange={(e) => setRoomDraft({ ...roomDraft, price_per_night: e.target.value })} /></label>
                <label>{t.quantity || "Quantity"}<input type="number" min="1" required value={roomDraft.total_rooms} onChange={(e) => setRoomDraft({ ...roomDraft, total_rooms: e.target.value })} /></label>
              </div>
              <label>{t.description || "Description"}<textarea value={roomDraft.description} onChange={(e) => setRoomDraft({ ...roomDraft, description: e.target.value })} /></label>
              <button className="primary" type="submit" disabled={saving}>{t.addRoomType || "Save room type"}</button>
              <ul className="hotel-owner-list">{(hotel.hotel_room_types || []).map((item) => <li key={item.id}>{item.name} · {item.total_rooms} · {item.price_per_night} {hotel.currency}</li>)}</ul>
            </form>
          ) : (
            <form className="hotel-owner-form" onSubmit={createIndividualRoom}>
              <h3>{t.addRoom || "Add an individual room"}</h3>
              <div className="hotel-owner-grid">
                <label>{t.roomNumber || "Room number"}<input required value={individualRoomDraft.room_number} onChange={(e) => setIndividualRoomDraft({ ...individualRoomDraft, room_number: e.target.value })} /></label>
                <label>{t.capacity || "Capacity"}<input type="number" min="1" required value={individualRoomDraft.capacity} onChange={(e) => setIndividualRoomDraft({ ...individualRoomDraft, capacity: e.target.value })} /></label>
                <label>{t.beds || "Beds"}<input type="number" min="1" required value={individualRoomDraft.beds} onChange={(e) => setIndividualRoomDraft({ ...individualRoomDraft, beds: e.target.value })} /></label>
                <label>{t.pricePerNight || "Price per night"} ({hotel.currency})<input type="number" min="1" step="0.01" required value={individualRoomDraft.price_per_night} onChange={(e) => setIndividualRoomDraft({ ...individualRoomDraft, price_per_night: e.target.value })} /></label>
              </div>
              <label>{t.description || "Description"}<textarea value={individualRoomDraft.description} onChange={(e) => setIndividualRoomDraft({ ...individualRoomDraft, description: e.target.value })} /></label>
              <button className="primary" type="submit" disabled={saving}>{t.addRoom || "Save room"}</button>
              <ul className="hotel-owner-list">{(hotel.hotel_rooms || []).map((item) => <li key={item.id}>{item.room_number} · {item.capacity} · {item.price_per_night} {hotel.currency} · {item.status}</li>)}</ul>
            </form>
          )}

          <div className="hotel-owner-form">
            <h3>{t.reservations || "Reservations"}</h3>
            {bookings.length === 0 ? <p>{t.noReservations || "No reservations yet."}</p> : (
              <div className="hotel-owner-bookings">
                {bookings.map((booking) => (
                  <article className="hotel-owner-booking" key={booking.id}>
                    <div><strong>{booking.check_in} → {booking.check_out}</strong><p>{booking.num_adults} {t.guests || "guests"} · {booking.num_rooms} {t.rooms || "rooms"} · {booking.total_price} {booking.currency}</p><small>{booking.guest_id.slice(0, 8)} · {booking.status}</small></div>
                    <div className="hotel-booking-actions">
                      {booking.status === "pending" && <><button type="button" className="primary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "accept")}>{t.accept || "Accept"}</button><button type="button" className="secondary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "reject")}>{t.reject || "Reject"}</button></>}
                      {booking.status === "accepted" && <button type="button" className="secondary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "cancel")}>{t.cancel || "Cancel"}</button>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
