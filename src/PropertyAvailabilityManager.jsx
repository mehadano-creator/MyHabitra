import { useCallback, useEffect, useMemo, useState } from "react";
import "./PropertyAvailabilityManager.css";

const copy = {
  fr: {
    title: "Calendrier de disponibilité",
    intro: "Bloquez les dates où votre logement n’est pas disponible. Les dates déjà réservées restent protégées.",
    listing: "Choisir une annonce",
    choose: "Sélectionner une annonce",
    start: "Date de début",
    end: "Date de fin",
    add: "Bloquer cette période",
    adding: "Enregistrement…",
    blocked: "Périodes bloquées",
    empty: "Aucune période bloquée pour cette annonce.",
    remove: "Retirer",
    loading: "Chargement du calendrier…",
    noListings: "Aucune annonce locative active.",
    saved: "Période bloquée avec succès.",
    removed: "Période retirée.",
    invalid: "La date de fin doit être égale ou postérieure à la date de début.",
    error: "Impossible de mettre à jour le calendrier : ",
    overlap: "Cette période chevauche une période déjà bloquée ou réservée. Choisissez d’autres dates.",
    hint: "Les dates bloquées ne peuvent plus être demandées par les voyageurs."
  },
  en: {
    title: "Availability calendar",
    intro: "Block dates when your rental is unavailable. Existing reservations remain protected.",
    listing: "Choose a listing",
    choose: "Select a listing",
    start: "Start date",
    end: "End date",
    add: "Block this period",
    adding: "Saving…",
    blocked: "Blocked periods",
    empty: "No blocked periods for this listing.",
    remove: "Remove",
    loading: "Loading calendar…",
    noListings: "No active rental listings.",
    saved: "Dates blocked successfully.",
    removed: "Period removed.",
    invalid: "The end date must be on or after the start date.",
    error: "Could not update the calendar: ",
    overlap: "These dates overlap an existing blocked or booked period. Choose different dates.",
    hint: "Travellers will not be able to request dates you block."
  },
  ar: {
    title: "تقويم التوفر",
    intro: "سدّ الأيام اللي ما بقاتش فيها الإقامة متاحة. الحجوزات الموجودة محمية.",
    listing: "اختار الإعلان",
    choose: "اختار إعلاناً",
    start: "تاريخ البداية",
    end: "تاريخ النهاية",
    add: "سدّ هاد الفترة",
    adding: "جارٍ الحفظ…",
    blocked: "الفترات المسدودة",
    empty: "ما كايناش فترات مسدودة فهاد الإعلان.",
    remove: "حذف الفترة",
    loading: "جارٍ تحميل التقويم…",
    noListings: "ما عندك حتى إعلان كراء نشط.",
    saved: "تسدّات الفترة بنجاح.",
    removed: "تحيدات الفترة.",
    invalid: "تاريخ النهاية خاصو يكون هو أو من بعد تاريخ البداية.",
    error: "ما قدرناش نحدّثو التقويم: ",
    overlap: "هاد الفترة كتتداخل مع فترة مسدودة أو حجز موجود. اختار تواريخ أخرى.",
    hint: "المسافرون ما غاديش يقدرو يطلبو التواريخ اللي سديتي."
  }
};

export default function PropertyAvailabilityManager({ supabase, user, lang = "fr" }) {
  const t = copy[lang] || copy.fr;
  const [properties, setProperties] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [propertyId, setPropertyId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadCalendar = useCallback(async () => {
    if (!supabase || !user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const { data: listings, error: listingsError } = await supabase
      .from("properties")
      .select("id,title,city,currency")
      .eq("owner_id", user.id)
      .eq("type", "Rent")
      .is("owner_archived_at", null)
      .order("created_at", { ascending: false })
      .limit(100);
    if (listingsError) {
      setError(t.error + listingsError.message);
      setLoading(false);
      return;
    }
    const safeListings = listings || [];
    setProperties(safeListings);
    const currentId = safeListings.some((item) => String(item.id) === String(propertyId))
      ? String(propertyId)
      : safeListings[0] ? String(safeListings[0].id) : "";
    setPropertyId(currentId);
    if (!safeListings.length) {
      setPeriods([]);
      setLoading(false);
      return;
    }
    const { data: blocked, error: periodsError } = await supabase
      .from("property_occupancy_periods")
      .select("id,property_id,start_date,end_date")
      .in("property_id", safeListings.map((item) => item.id))
      .order("start_date", { ascending: true });
    if (periodsError) setError(t.error + periodsError.message);
    else setPeriods(blocked || []);
    setLoading(false);
  }, [supabase, user?.id, propertyId, t.error]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const visiblePeriods = useMemo(
    () => periods.filter((item) => String(item.property_id) === String(propertyId)),
    [periods, propertyId]
  );
  const selectedProperty = properties.find((item) => String(item.id) === String(propertyId));
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  async function addPeriod(event) {
    event.preventDefault();
    setNotice("");
    setError("");
    if (!propertyId || !startDate || !endDate || endDate < startDate) {
      setError(t.invalid);
      return;
    }
    setSaving(true);
    const { error: insertError } = await supabase.from("property_occupancy_periods").insert({
      property_id: Number(propertyId),
      start_date: startDate,
      end_date: endDate
    });
    if (insertError) {
      const overlap = /overlap|exclusion|property_occupancy_periods_no_overlap/i.test(insertError.message || "");
      setError(overlap ? t.overlap : t.error + insertError.message);
    } else {
      setNotice(t.saved);
      setStartDate("");
      setEndDate("");
      await loadCalendar();
    }
    setSaving(false);
  }

  async function removePeriod(period) {
    setNotice("");
    setError("");
    setBusyId(period.id);
    const { error: deleteError } = await supabase
      .from("property_occupancy_periods")
      .delete()
      .eq("id", period.id)
      .eq("property_id", period.property_id);
    if (deleteError) setError(t.error + deleteError.message);
    else {
      setPeriods((current) => current.filter((item) => item.id !== period.id));
      setNotice(t.removed);
    }
    setBusyId("");
  }

  return (
    <section className="availability-manager" dir={lang === "ar" ? "rtl" : "ltr"}>
      <header>
        <h3>{t.title}</h3>
        <p>{t.intro}</p>
      </header>
      {loading ? <p role="status">{t.loading}</p> : properties.length === 0 ? <p>{t.noListings}</p> : (
        <>
          <label className="availability-listing-select">{t.listing}
            <select value={propertyId} onChange={(event) => setPropertyId(event.target.value)}>
              {properties.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.city || "—"}</option>)}
            </select>
          </label>
          {selectedProperty && <p className="availability-selected">{selectedProperty.title} · {selectedProperty.city || "—"}</p>}
          <form className="availability-period-form" onSubmit={addPeriod}>
            <label>{t.start}<input type="date" value={startDate} min={today} onChange={(event) => setStartDate(event.target.value)} required /></label>
            <label>{t.end}<input type="date" value={endDate} min={startDate || today} onChange={(event) => setEndDate(event.target.value)} required /></label>
            <button type="submit" disabled={saving || !propertyId}>{saving ? t.adding : t.add}</button>
          </form>
          <p className="availability-hint">{t.hint}</p>
          <div className="availability-periods">
            <h4>{t.blocked}</h4>
            {visiblePeriods.length === 0 ? <p>{t.empty}</p> : visiblePeriods.map((period) => (
              <article key={period.id}>
                <span>{period.start_date} → {period.end_date}</span>
                <button type="button" onClick={() => removePeriod(period)} disabled={busyId === period.id}>{busyId === period.id ? "…" : t.remove}</button>
              </article>
            ))}
          </div>
        </>
      )}
      {error && <p className="availability-error" role="alert">{error}</p>}
      {notice && <p className="availability-success" role="status">{notice}</p>}
    </section>
  );
}
