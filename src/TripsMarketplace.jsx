import { useCallback, useEffect, useState } from "react";
import "./TripsMarketplace.css";

const copy = {
  fr: {
    eyebrow: "EXPÉRIENCES & DÉCOUVERTES", title: "Partez à l’aventure.",
    intro: "Découvrez des excursions, des activités et des expériences proposées par des organisateurs.",
    explore: "Explorer", organize: "Proposer une sortie", destination: "Ville ou destination",
    all: "Toutes les expériences", categories: ["Nature", "Aventure", "Mer", "Culture", "Excursion", "Famille", "Autre"],
    date: "Date de départ", price: "Prix par personne", duration: "Durée", hours: "heures",
    spots: "places disponibles", details: "Voir les détails", book: "Demander une place",
    organizer: "Organisateur", meeting: "Point de rencontre", itinerary: "Programme",
    description: "Description", titleLabel: "Nom de l’expérience", country: "Pays",
    category: "Catégorie", endDate: "Date de fin", capacity: "Nombre total de places",
    image: "URL de la photo (facultatif)", publish: "Publier l’expérience",
    close: "Fermer", noTrips: "Aucune expérience publiée pour le moment.",
    login: "Connectez-vous pour continuer.", requestSent: "Votre demande a été envoyée.",
    requestFailed: "Impossible d’envoyer la demande.", publishFailed: "Publication impossible.",
    published: "Votre expérience est publiée.", myTrips: "Mes expériences",
    requests: "Demandes reçues", pending: "En attente", accepted: "Acceptée",
    rejected: "Refusée", cancelled: "Annulée", participants: "Participants",
    message: "Message pour l’organisateur (facultatif)", send: "Envoyer la demande",
    noRequests: "Aucune demande reçue.", myRequests: "Mes demandes", cancelRequest: "Annuler la demande", currency: "Devise", required: "Veuillez remplir les champs obligatoires.",
    signIn: "Se connecter", organizerProfile: "Profil de l’organisateur", viewProfile: "Voir le profil", tripsHosted: "Expériences proposées", noHostedTrips: "Aucune expérience publiée.", verified: "Profil LocaHome", about: "À propos"
  },
  en: {
    eyebrow: "EXPERIENCES & DISCOVERIES", title: "Go somewhere wonderful.",
    intro: "Explore trips, activities and local experiences offered by independent organizers.",
    explore: "Explore", organize: "Host a trip", destination: "City or destination",
    all: "All experiences", categories: ["Nature", "Adventure", "Sea", "Culture", "Excursion", "Family", "Other"],
    date: "Departure date", price: "Price per person", duration: "Duration", hours: "hours",
    spots: "spots available", details: "View details", book: "Request a spot",
    organizer: "Organizer", meeting: "Meeting point", itinerary: "Itinerary",
    description: "Description", titleLabel: "Experience name", country: "Country",
    category: "Category", endDate: "End date", capacity: "Total capacity",
    image: "Photo URL (optional)", publish: "Publish experience",
    close: "Close", noTrips: "No experiences have been published yet.",
    login: "Sign in to continue.", requestSent: "Your request has been sent.",
    requestFailed: "Could not send your request.", publishFailed: "Could not publish this experience.",
    published: "Your experience is now published.", myTrips: "My experiences",
    requests: "Booking requests", pending: "Pending", accepted: "Accepted",
    rejected: "Rejected", cancelled: "Cancelled", participants: "Participants",
    message: "Message to organizer (optional)", send: "Send request",
    noRequests: "No requests yet.", myRequests: "My requests", cancelRequest: "Cancel request", currency: "Currency", required: "Please complete the required fields.",
    signIn: "Sign in", organizerProfile: "Organizer profile", viewProfile: "View profile", tripsHosted: "Experiences hosted", noHostedTrips: "No published experiences yet.", verified: "LocaHome profile", about: "About"
  },
  ar: {
    eyebrow: "تجارب واكتشافات", title: "انطلق في مغامرة جديدة.",
    intro: "اكتشف الرحلات والأنشطة والتجارب المحلية التي يقدمها منظمو الرحلات.",
    explore: "اكتشف", organize: "نظّم رحلة", destination: "المدينة أو الوجهة",
    all: "جميع التجارب", categories: ["الطبيعة", "المغامرة", "البحر", "الثقافة", "جولة", "عائلية", "أخرى"],
    date: "تاريخ الانطلاق", price: "السعر للفرد", duration: "المدة", hours: "ساعات",
    spots: "أماكن متاحة", details: "التفاصيل", book: "طلب الحجز",
    organizer: "المنظم", meeting: "نقطة اللقاء", itinerary: "برنامج الرحلة",
    description: "الوصف", titleLabel: "اسم التجربة", country: "البلد",
    category: "التصنيف", endDate: "تاريخ النهاية", capacity: "عدد الأماكن",
    image: "رابط الصورة (اختياري)", publish: "نشر الرحلة",
    close: "إغلاق", noTrips: "لا توجد رحلات منشورة حالياً.",
    login: "سجّل الدخول للمتابعة.", requestSent: "تم إرسال طلبك.",
    requestFailed: "تعذر إرسال الطلب.", publishFailed: "تعذر نشر الرحلة.",
    published: "تم نشر رحلتك.", myTrips: "رحلاتي",
    requests: "طلبات الحجز", pending: "قيد الانتظار", accepted: "مقبول",
    rejected: "مرفوض", cancelled: "ملغى", participants: "المشاركون",
    message: "رسالة للمنظم (اختياري)", send: "إرسال طلب الحجز",
    noRequests: "لا توجد طلبات بعد.", myRequests: "طلباتي", cancelRequest: "إلغاء الطلب", currency: "العملة", required: "يرجى ملء الحقول المطلوبة.",
    signIn: "تسجيل الدخول", organizerProfile: "ملف منظم الرحلات", viewProfile: "عرض الملف الشخصي", tripsHosted: "الرحلات التي ينظمها", noHostedTrips: "لا توجد رحلات منشورة حالياً.", verified: "ملف LocaHome", about: "نبذة"
  }
};

const emptyForm = {
  title: "", destination: "", country: "Morocco", category: "Nature",
  description: "", itinerary: "", start_date: "", end_date: "",
  duration_hours: "4", price: "", currency: "MAD", capacity: "10",
  meeting_point: "", cover_image: "", departure_city: "", transport_type: "", accommodation_type: "",
  package_details: { included_services: "", meals: "", luggage_info: "" }
};

function formatDate(value, locale) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value + "T12:00:00"));
}

export default function TripsMarketplace({ supabase, user, lang = "fr", onRequireLogin }) {
  const t = copy[lang] || copy.fr;
  const rtl = lang === "ar";
  const locale = lang === "ar" ? "ar" : lang === "en" ? "en" : "fr";
  const [trips, setTrips] = useState([]);
  const [mine, setMine] = useState([]);
  const [requests, setRequests] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [cancellingRequestId, setCancellingRequestId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [destination, setDestination] = useState("");
  const [category, setCategory] = useState("all");
  const [organizeOpen, setOrganizeOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [participants, setParticipants] = useState("1");
  const [bookingMessage, setBookingMessage] = useState("");
  const [organizerProfile, setOrganizerProfile] = useState(null);
  const [organizerTrips, setOrganizerTrips] = useState([]);
  const [organizerLoading, setOrganizerLoading] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); setError("Supabase is not configured."); return; }
    setLoading(true);
    setError("");
    const { data, error: loadError } = await supabase.from("trips")
      .select("id, organizer_id, title, destination, country, category, description, itinerary, start_date, end_date, duration_hours, price, currency, capacity, booked_spots, meeting_point, cover_image, status, created_at, departure_city, transport_type, accommodation_type, package_details")
      .eq("status", "published").order("start_date", { ascending: true });
    if (loadError) setError(loadError.message);
    else setTrips(data || []);
    if (user?.id) {
      const { data: ownTrips } = await supabase.from("trips")
        .select("id, title, destination, start_date, status")
        .eq("organizer_id", user.id)
        .order("created_at", { ascending: false });
      const ownedTripIds = (ownTrips || []).map((trip) => trip.id);
      const { data: ownRequests } = ownedTripIds.length
        ? await supabase.from("trip_bookings")
          .select("id, trip_id, user_id, participants, message, status, created_at, trips(title, destination, start_date)")
          .in("trip_id", ownedTripIds)
          .order("created_at", { ascending: false })
        : { data: [] };
      const { data: guestRequests } = await supabase.from("trip_bookings")
        .select("id, trip_id, participants, message, status, created_at, trips(title, destination, start_date)")
        .eq("user_id", user.id).order("created_at", { ascending: false });
      setMine(ownTrips || []);
      setRequests(ownRequests || []);
      setMyRequests(guestRequests || []);
    } else { setMine([]); setRequests([]); setMyRequests([]); }
    setLoading(false);
  }, [supabase, user?.id]);

  useEffect(() => { load(); }, [load]);

  async function openOrganizerProfile(organizerId) {
    if (!organizerId || !supabase) return;
    setOrganizerLoading(true);
    setOrganizerProfile({ id: organizerId, full_name: "", avatar_url: "", cover_url: "", city: "", country: "", about_me: "", verified: false });
    setOrganizerTrips([]);
    try {
      const [{ data: profileData, error: profileError }, { data: hostedTrips, error: tripsError }] = await Promise.all([
        supabase.rpc("get_public_profile", { p_user_id: organizerId }),
        supabase.from("trips").select("id, organizer_id, title, destination, country, category, description, start_date, duration_hours, price, currency, capacity, booked_spots, cover_image, status").eq("organizer_id", organizerId).eq("status", "published").gte("start_date", new Date().toISOString().slice(0, 10)).order("start_date", { ascending: true })
      ]);
      if (tripsError) throw tripsError;
      if (profileError) throw profileError;
      const publicProfile = Array.isArray(profileData) ? profileData[0] : profileData;
      if (publicProfile) setOrganizerProfile({ ...publicProfile, id: organizerId });
      setOrganizerTrips(hostedTrips || []);
    } catch (profileError) {
      setError(profileError?.message || t.login);
    } finally { setOrganizerLoading(false); }
  }

  const filtered = trips.filter((trip) =>
    (category === "all" || trip.category === category)
    && (!destination.trim() || `${trip.destination} ${trip.country}`.toLowerCase().includes(destination.trim().toLowerCase()))
  );

  async function publish(event) {
    event.preventDefault();
    if (!user) { onRequireLogin?.(); return; }
    if (!form.title.trim() || !form.destination.trim() || !form.start_date || !form.price || Number(form.capacity) < 1) {
      setError(t.required); return;
    }
    setError(""); setNotice("");
    const payload = {
      ...form, title: form.title.trim(), destination: form.destination.trim(),
      price: Number(form.price), duration_hours: Number(form.duration_hours),
      capacity: Number(form.capacity), booked_spots: 0, organizer_id: user.id, status: "published",
      departure_city: form.departure_city.trim() || null,
      transport_type: form.transport_type || null,
      accommodation_type: form.accommodation_type || null,
      package_details: { included_services: String(form.package_details.included_services || "").trim(), meals: String(form.package_details.meals || "").trim(), luggage_info: String(form.package_details.luggage_info || "").trim() }
    };
    const { error: insertError } = await supabase.from("trips").insert(payload);
    if (insertError) { setError(insertError.message || t.publishFailed); return; }
    setNotice(t.published); setForm(emptyForm); setOrganizeOpen(false); await load();
  }

  async function requestSpot(event) {
    event.preventDefault();
    if (!user) { onRequireLogin?.(); return; }
    const count = Math.max(1, Math.min(20, Number(participants) || 1));
    const { error: insertError } = await supabase.from("trip_bookings").insert({
      trip_id: selected.id, user_id: user.id, participants: count,
      message: bookingMessage.trim() || null, status: "pending"
    });
    if (insertError) { setError(insertError.message || t.requestFailed); return; }
    setNotice(t.requestSent); setSelected(null); setBookingMessage(""); await load();
  }

  async function updateRequest(id, status) {
    const { error: updateError } = await supabase.from("trip_bookings").update({ status }).eq("id", id);
    if (updateError) setError(updateError.message);
    else await load();
  }

  async function cancelMyRequest(id) {
    setCancellingRequestId(id);
    setError("");
    const { error: cancelError } = await supabase.rpc("cancel_my_trip_booking", { p_booking_id: id });
    if (cancelError) setError(cancelError.message);
    else { setNotice(t.cancelled); await load(); }
    setCancellingRequestId("");
  }

  const field = (key, label, type = "text", required = false) => (
    <label className="trips-field" key={key}><span>{label}</span>
      <input type={type} value={form[key]} required={required}
        onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
    </label>
  );

  return (
    <section className={`trips-page${rtl ? " trips-rtl" : ""}`} dir={rtl ? "rtl" : "ltr"}>
      <section className="trips-hero">
        <div className="trips-hero-copy">
          <span className="trips-eyebrow">✦ {t.eyebrow}</span>
          <h1>{t.title}</h1><p>{t.intro}</p>
          <div className="trips-hero-actions">
            <button type="button" className="trips-primary" onClick={() => document.getElementById("trips-results")?.scrollIntoView({ behavior: "smooth" })}>{t.explore}</button>
            <button type="button" className="trips-secondary" onClick={() => { if (!user) onRequireLogin?.(); else setOrganizeOpen(true); }}>＋ {t.organize}</button>
          </div>
        </div>
        <div className="trips-hero-art" aria-hidden="true"><span>✈</span><i>⌁</i><b>◉</b></div>
      </section>

      <section className="trips-content" id="trips-results">
        <div className="trips-toolbar">
          <label><span>{t.destination}</span><input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder={t.destination} /></label>
          <label><span>{t.category}</span><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">{t.all}</option>{t.categories.map((name, i) => <option key={i} value={["Nature","Adventure","Sea","Culture","Excursion","Family","Other"][i]}>{name}</option>)}</select></label>
        </div>
        {error && <p className="trips-alert" role="alert">{error}</p>}
        {notice && <p className="trips-notice" role="status">{notice}</p>}
        {loading ? <p className="trips-empty">…</p> : filtered.length ? (
          <div className="trips-grid">{filtered.map((trip) => (
            <article className="trip-card" key={trip.id}>
              <button className="trip-card-image" type="button" onClick={() => setSelected(trip)} style={trip.cover_image ? { backgroundImage: `linear-gradient(180deg, transparent, rgba(8,20,34,.25)),url("${trip.cover_image}")` } : undefined}>
                {!trip.cover_image && <span>✦</span>}<small>{trip.category}</small>
              </button>
              <div className="trip-card-body"><div className="trip-card-meta"><span>⌖ {trip.destination}, {trip.country}</span><span>{formatDate(trip.start_date, locale)}</span></div>
                <h2>{trip.title}</h2><p>{trip.description}</p>
                <div className="trip-card-bottom"><strong>{Number(trip.price).toLocaleString(locale)} {trip.currency} <small>/ {locale === "ar" ? "للفرد" : locale === "en" ? "person" : "pers."}</small></strong><button type="button" onClick={() => setSelected(trip)}>{t.details} →</button></div>
                <small className="trip-spots">{Math.max(0, Number(trip.capacity) - Number(trip.booked_spots || 0))} {t.spots}</small>
              </div>
            </article>
          ))}</div>
        ) : <p className="trips-empty">{t.noTrips}</p>}
      </section>

      {user && <section className="trips-organizer-area">
        <div className="trips-section-title"><div><span className="trips-eyebrow">{t.organizer}</span><h2>{t.myTrips}</h2></div><button className="trips-primary" type="button" onClick={() => setOrganizeOpen(true)}>＋ {t.organize}</button></div>
        <button className="trips-profile-link" type="button" onClick={() => openOrganizerProfile(user.id)}>{t.viewProfile} →</button>
        {mine.map((trip) => <div className="trips-own-row" key={trip.id}><strong>{trip.title}</strong><span>{trip.destination} · {formatDate(trip.start_date, locale)}</span><small>{trip.status}</small></div>)}
        <h3>{t.requests}</h3>
        {requests.length ? requests.map((request) => <div className="trips-request-row" key={request.id}>
          <div><strong>{request.trips?.title || "Trip"}</strong><span>{request.participants} · {t.participants}</span><small>{request.message}</small></div>
          <span>{t[request.status] || request.status}</span>
          {request.status === "pending" && <div className="trips-request-actions"><button type="button" onClick={() => updateRequest(request.id, "accepted")}>{t.accepted}</button><button type="button" onClick={() => updateRequest(request.id, "rejected")}>{t.rejected}</button></div>}
        </div>) : <p className="trips-empty">{t.noRequests}</p>}
      </section>}

      {user && <section className="trips-organizer-area trips-guest-requests">
        <h2>{t.myRequests}</h2>
        {myRequests.length ? myRequests.map((request) => <div className="trips-request-row" key={request.id}>
          <div><strong>{request.trips?.title || "Trip"}</strong><span>{request.trips?.destination || "—"} · {request.trips?.start_date ? formatDate(request.trips.start_date, locale) : "—"}</span><small>{request.participants} · {t.participants}</small></div>
          <span>{t[request.status] || request.status}</span>
          {request.status === "pending" && <button type="button" disabled={cancellingRequestId === request.id} onClick={() => { if (window.confirm(t.cancelRequest + "?")) cancelMyRequest(request.id); }}>{cancellingRequestId === request.id ? "…" : t.cancelRequest}</button>}
        </div>) : <p className="trips-empty">{t.noRequests}</p>}
      </section>}

      {organizeOpen && <div className="trips-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setOrganizeOpen(false); }}>
        <section className="trips-modal" role="dialog" aria-modal="true" aria-labelledby="trips-create-title">
          <div className="trips-modal-head"><h2 id="trips-create-title">{t.organize}</h2><button type="button" onClick={() => setOrganizeOpen(false)}>×</button></div>
          <form onSubmit={publish} className="trips-form">
            {field("title",""+t.titleLabel,"text",true)}{field("destination",t.destination,"text",true)}{field("country",t.country)}
            <label className="trips-field"><span>{t.category}</span><select value={form.category} onChange={(e) => setForm({...form,category:e.target.value})}>{["Nature","Adventure","Sea","Culture","Excursion","Family","Other"].map((v,i)=><option key={v} value={v}>{t.categories[i]}</option>)}</select></label>
            <label className="trips-field trips-field-wide"><span>{t.description}</span><textarea value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} rows="3" /></label>
            <label className="trips-field trips-field-wide"><span>{t.itinerary}</span><textarea value={form.itinerary} onChange={(e)=>setForm({...form,itinerary:e.target.value})} rows="3" /></label>
            {field("start_date",t.date,"date",true)}{field("end_date",t.endDate,"date")}
            {field("duration_hours",t.duration,"number")}{field("price",t.price,"number",true)}
            <label className="trips-field"><span>{t.currency}</span><select value={form.currency} onChange={(e)=>setForm({...form,currency:e.target.value})}>{["MAD","EUR","USD","GBP"].map(v=><option key={v}>{v}</option>)}</select></label>
            {field("capacity",t.capacity,"number",true)}{field("meeting_point",t.meeting)}
            {field("departure_city",lang === "ar" ? "مدينة الانطلاق" : lang === "en" ? "Departure city" : "Ville de départ")}
            <label className="trips-field"><span>Transport</span><select value={form.transport_type} onChange={(e) => setForm({...form, transport_type:e.target.value})}><option value="">—</option>{[["bus","Bus / Autocar"],["plane","Avion / Plane"],["train","Train"],["minibus","Minibus"],["car","Voiture / Car"],["other","Autre / Other"]].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
            <label className="trips-field"><span>{lang === "ar" ? "الإقامة" : lang === "en" ? "Accommodation" : "Hébergement"}</span><select value={form.accommodation_type} onChange={(e) => setForm({...form, accommodation_type:e.target.value})}><option value="">—</option>{[["hotel","Hotel"],["apartment","Apartment"],["camping","Camping"],["none","No accommodation"],["other","Other"]].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
            <label className="trips-field trips-field-wide"><span>{lang === "ar" ? "الخدمات المشمولة" : lang === "en" ? "Included services" : "Services inclus"}</span><textarea value={form.package_details.included_services} onChange={(e)=>setForm({...form,package_details:{...form.package_details,included_services:e.target.value}})} rows="2" /></label>
            <label className="trips-field"><span>{lang === "ar" ? "الوجبات" : lang === "en" ? "Meals" : "Repas"}</span><input value={form.package_details.meals} onChange={(e)=>setForm({...form,package_details:{...form.package_details,meals:e.target.value}})} /></label>
            <label className="trips-field"><span>{lang === "ar" ? "الأمتعة" : lang === "en" ? "Luggage information" : "Bagages"}</span><input value={form.package_details.luggage_info} onChange={(e)=>setForm({...form,package_details:{...form.package_details,luggage_info:e.target.value}})} /></label>
            <label className="trips-field trips-field-wide"><span>{t.image}</span><input value={form.cover_image} onChange={(e)=>setForm({...form,cover_image:e.target.value})} /></label>
            <button className="trips-primary trips-submit" type="submit">{t.publish}</button>
          </form>
        </section>
      </div>}

      {organizerProfile && <div className="trips-modal-backdrop trips-profile-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setOrganizerProfile(null); }}>
        <section className="trips-modal trips-organizer-profile" role="dialog" aria-modal="true" aria-labelledby="trips-organizer-profile-title">
          <div className="trips-modal-head"><h2 id="trips-organizer-profile-title">{t.organizerProfile}</h2><button type="button" onClick={() => setOrganizerProfile(null)}>×</button></div>
          {organizerLoading ? <p className="trips-empty">…</p> : <>
            <div className="trips-profile-cover" style={organizerProfile.cover_url ? { backgroundImage: "linear-gradient(180deg,transparent,#101d2c99),url(\"" + organizerProfile.cover_url + "\")" } : undefined}>
              <div className="trips-profile-avatar">{organizerProfile.avatar_url ? <img src={organizerProfile.avatar_url} alt="" /> : (organizerProfile.full_name || "✦").slice(0, 1).toUpperCase()}</div>
            </div>
            <div className="trips-profile-content"><span className="trips-eyebrow">{t.organizer}</span><h2>{organizerProfile.full_name || t.organizerProfile}</h2>
              <p className="trips-profile-location">⌖ {[organizerProfile.city, organizerProfile.country].filter(Boolean).join(", ") || "—"}</p>
              {organizerProfile.verified && <span className="trips-profile-verified">✓ {t.verified}</span>}
              {organizerProfile.about_me && <div className="trips-profile-about"><h3>{t.about}</h3><p>{organizerProfile.about_me}</p></div>}
              <div className="trips-profile-trips-head"><h3>{t.tripsHosted}</h3><span>{organizerTrips.length}</span></div>
              {organizerTrips.length ? <div className="trips-profile-trip-list">{organizerTrips.map((trip) => <article className="trips-profile-trip" key={trip.id}>
                {trip.cover_image ? <img src={trip.cover_image} alt="" loading="lazy" /> : <div className="trips-profile-trip-placeholder">✦</div>}
                <div><strong>{trip.title}</strong><small>{trip.destination} · {formatDate(trip.start_date, locale)}</small><b>{Number(trip.price).toLocaleString(locale)} {trip.currency}</b></div>
              </article>)}</div> : <p className="trips-empty">{t.noHostedTrips}</p>}
            </div>
          </>}
        </section>
      </div>}

      {selected && <div className="trips-modal-backdrop" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget)setSelected(null);}}>
        <section className="trips-modal" role="dialog" aria-modal="true">
          <div className="trips-modal-head"><h2>{selected.title}</h2><button type="button" onClick={()=>setSelected(null)}>×</button></div>
          <p className="trips-detail-location">⌖ {selected.destination}, {selected.country} · {formatDate(selected.start_date,locale)}</p>
          <p>{selected.description}</p><h3>{t.itinerary}</h3><p>{selected.itinerary || "—"}</p>
          <p><strong>{t.meeting}:</strong> {selected.meeting_point || "—"}</p>
           {selected.departure_city && <p><strong>{lang === "ar" ? "مدينة الانطلاق" : lang === "en" ? "Departure city" : "Ville de départ"}:</strong> {selected.departure_city}</p>}
           {selected.transport_type && <p><strong>Transport:</strong> {selected.transport_type}</p>}
           {selected.accommodation_type && <p><strong>{lang === "ar" ? "الإقامة" : lang === "en" ? "Accommodation" : "Hébergement"}:</strong> {selected.accommodation_type}</p>}
           {selected.package_details?.included_services && <p><strong>{lang === "ar" ? "الخدمات المشمولة" : lang === "en" ? "Included services" : "Services inclus"}:</strong> {selected.package_details.included_services}</p>}
           {selected.package_details?.meals && <p><strong>{lang === "ar" ? "الوجبات" : lang === "en" ? "Meals" : "Repas"}:</strong> {selected.package_details.meals}</p>}
           {selected.package_details?.luggage_info && <p><strong>{lang === "ar" ? "الأمتعة" : lang === "en" ? "Luggage" : "Bagages"}:</strong> {selected.package_details.luggage_info}</p>}
          <button className="trips-organizer-preview" type="button" onClick={() => { setSelected(null); openOrganizerProfile(selected.organizer_id); }}><span className="trips-organizer-avatar">✦</span><span><small>{t.organizer}</small><strong>{t.viewProfile}</strong></span><span aria-hidden="true">→</span></button>
          <p><strong>{t.duration}:</strong> {selected.duration_hours} {t.hours}</p>
          <p className="trips-detail-price">{Number(selected.price).toLocaleString(locale)} {selected.currency}</p>
          <form className="trips-book-form" onSubmit={requestSpot}>
            <label>{t.participants}<input type="number" min="1" max="20" value={participants} onChange={(e)=>setParticipants(e.target.value)} /></label>
            <label>{t.message}<textarea rows="2" value={bookingMessage} onChange={(e)=>setBookingMessage(e.target.value)} /></label>
            <button className="trips-primary" type="submit">{t.send}</button>
          </form>
        </section>
      </div>}
    </section>
  );
}
