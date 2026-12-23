import { useEffect, useState } from "react";
import { hotelTranslations } from "./hotelTranslations.js";

const SUPPORTED_CURRENCIES = [
  "AED", "ARS", "AUD", "BDT", "BHD", "BRL", "CAD", "CHF", "CLP", "CNY",
  "COP", "CZK", "DKK", "DZD", "EGP", "EUR", "GBP", "GHS", "HKD", "HUF",
  "IDR", "ILS", "INR", "IQD", "JOD", "JPY", "KES", "KRW", "KWD", "MAD",
  "MXN", "MYR", "NGN", "NOK", "NPR", "NZD", "OMR", "PEN", "PHP", "PKR",
  "PLN", "QAR", "RON", "SAR", "SEK", "SGD", "THB", "TND", "TRY", "TWD",
  "TZS", "UAH", "UGX", "USD", "VND", "XOF", "XAF", "ZAR"
];

const COUNTRY_CURRENCY = {
  Morocco: "MAD", Maroc: "MAD", France: "EUR", Germany: "EUR", Spain: "EUR",
  Italy: "EUR", Portugal: "EUR", Netherlands: "EUR", Belgium: "EUR",
  "United States": "USD", "United States of America": "USD",
  "United Kingdom": "GBP", Canada: "CAD", Australia: "AUD", "New Zealand": "NZD",
  Switzerland: "CHF", Japan: "JPY", China: "CNY", India: "INR",
  "United Arab Emirates": "AED", "Saudi Arabia": "SAR", Qatar: "QAR",
  Kuwait: "KWD", Bahrain: "BHD", Oman: "OMR", Egypt: "EGP",
  "South Africa": "ZAR", Nigeria: "NGN", Kenya: "KES", Ghana: "GHS",
  Senegal: "XOF", "Côte d’Ivoire": "XOF", "Ivory Coast": "XOF",
  Cameroon: "XAF", Tunisia: "TND", Algeria: "DZD", Turkey: "TRY",
  Singapore: "SGD", Malaysia: "MYR", Thailand: "THB", Indonesia: "IDR",
  Philippines: "PHP", Vietnam: "VND", Mexico: "MXN", Brazil: "BRL",
  Argentina: "ARS", Chile: "CLP", Colombia: "COP", Peru: "PEN",
  Poland: "PLN", Sweden: "SEK", Norway: "NOK", Denmark: "DKK",
  Czechia: "CZK", "Czech Republic": "CZK", Hungary: "HUF", Romania: "RON",
  Ukraine: "UAH", Israel: "ILS", Pakistan: "PKR", Bangladesh: "BDT",
  Nepal: "NPR", Iraq: "IQD", Jordan: "JOD"
};
function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function currencyForCountry(country) {
  const key = String(country || "").trim();
  const normalized = key.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const aliases = {
    maroc: "MAD", morocco: "MAD", "المغرب": "MAD",
    france: "EUR", "فرنسا": "EUR",
    "espagne": "EUR", "اسبانيا": "EUR", "إسبانيا": "EUR",
    allemagne: "EUR", "ألمانيا": "EUR", almaniya: "EUR",
    italie: "EUR", "إيطاليا": "EUR", "ايطاليا": "EUR",
    portugal: "EUR", "البرتغال": "EUR", "pays-bas": "EUR",
    "etats-unis": "USD", "etats-unis d'amerique": "USD",
    "united states": "USD", "united states of america": "USD", usa: "USD",
    "المملكة المتحدة": "GBP", "royaume-uni": "GBP", "united kingdom": "GBP",
    "grande-bretagne": "GBP", "بريطانيا": "GBP",
    "nouvelle-zelande": "NZD", "كندا": "CAD", "canada": "CAD",
    "استراليا": "AUD", "أستراليا": "AUD", australie: "AUD",
    "الامارات العربية المتحدة": "AED", "الإمارات العربية المتحدة": "AED",
    "emirats arabes unis": "AED", "السعودية": "SAR", "arabie saoudite": "SAR",
    "قطر": "QAR", "الكويت": "KWD", "البحرين": "BHD", "عمان": "OMR",
    "مصر": "EGP", "الجزائر": "DZD", "تونس": "TND",
    "جنوب افريقيا": "ZAR", "أفريقيا الجنوبية": "ZAR",
    "كوت ديفوار": "XOF", "cote d'ivoire": "XOF",
    "اليابان": "JPY", "الصين": "CNY", "الهند": "INR",
    "باكستان": "PKR", "بنغلاديش": "BDT", "العراق": "IQD", "الأردن": "JOD"
  };
  if (aliases[normalized]) return aliases[normalized];
  const match = Object.entries(COUNTRY_CURRENCY).find(([name]) =>
    name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase() === normalized
  );
  return match?.[1] || "";
}

const emptyHotel = {
  name: "", description: "", address: "", city: "", country: "",
  contact_name: "", phone: "", email: "",
  currency: "", category: "hotel", room_management_mode: "room_types",
  booking_mode: "request_to_book"
};

const emptyRoom = { name: "", description: "", capacity: "2", beds: "1", price_per_night: "", total_rooms: "1" };
const emptyIndividualRoom = { room_number: "", description: "", capacity: "2", beds: "1", price_per_night: "" };

const emptyHotelDetails = { star_rating: "0", check_in_time: "15:00", check_out_time: "11:00", cancellation_policy: "moderate", amenities_text: "", breakfast_included: false, pool: false, parking: false, wifi: true, restaurant: false, airport_transfer: false, pets_allowed: false, smoking_allowed: false, reception_24h: false, house_rules: "" };
function detailsFromMetadata(metadata = {}) {
  return { ...emptyHotelDetails, star_rating: String(metadata.star_rating ?? 0), check_in_time: metadata.check_in_time || "15:00", check_out_time: metadata.check_out_time || "11:00", cancellation_policy: metadata.cancellation_policy || "moderate", amenities_text: Array.isArray(metadata.amenities) ? metadata.amenities.join(", ") : "", breakfast_included: Boolean(metadata.breakfast_included), pool: Boolean(metadata.pool), parking: Boolean(metadata.parking), wifi: metadata.wifi !== false, restaurant: Boolean(metadata.restaurant), airport_transfer: Boolean(metadata.airport_transfer), pets_allowed: Boolean(metadata.pets_allowed), smoking_allowed: Boolean(metadata.smoking_allowed), reception_24h: Boolean(metadata.reception_24h), house_rules: metadata.house_rules || "" };
}
function detailsToMetadata(details, existing = {}) {
  return { ...existing, star_rating: Number(details.star_rating) || 0, check_in_time: details.check_in_time, check_out_time: details.check_out_time, cancellation_policy: details.cancellation_policy, amenities: details.amenities_text.split(",").map((item) => item.trim()).filter(Boolean), breakfast_included: details.breakfast_included, pool: details.pool, parking: details.parking, wifi: details.wifi, restaurant: details.restaurant, airport_transfer: details.airport_transfer, pets_allowed: details.pets_allowed, smoking_allowed: details.smoking_allowed, reception_24h: details.reception_24h, house_rules: details.house_rules.trim() };
}

export default function HotelOwnerDashboard({ supabase, user, lang = "fr", baseT = {}, bookingsOnly = false, preferredHotelId = null }) {
  const t = { ...(hotelTranslations[lang] || hotelTranslations.fr), ...baseT };
  const [hotel, setHotel] = useState(null);
  const [hotels, setHotels] = useState([]);
  const [selectedHotelId, setSelectedHotelId] = useState("");
  const [creatingHotel, setCreatingHotel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hotelDraft, setHotelDraft] = useState(emptyHotel);
  const [roomDraft, setRoomDraft] = useState(emptyRoom);
  const [individualRoomDraft, setIndividualRoomDraft] = useState(emptyIndividualRoom);
  const [bookings, setBookings] = useState([]);
  const [bookingBusyId, setBookingBusyId] = useState("");
  const [bookingFilter, setBookingFilter] = useState("all");
  const filteredHotelBookings = bookings.filter((booking) => {
    if (bookingFilter === "pending") return booking.status === "pending";
    if (bookingFilter === "active") return ["accepted", "checked_in"].includes(booking.status);
    if (bookingFilter === "completed") return booking.status === "checked_out";
    if (bookingFilter === "closed") return ["cancelled", "rejected"].includes(booking.status);
    return true;
  });
  const renderBookingFilters = (isArabic, isEnglish) => (
    <div className="hotel-owner-booking-filters" role="group" aria-label={isArabic ? "تصفية الحجوزات" : isEnglish ? "Filter reservations" : "Filtrer les réservations"}>
      {[
        ["all", isArabic ? "الكل" : isEnglish ? "All" : "Tout", bookings.length],
        ["pending", isArabic ? "معلقة" : isEnglish ? "Pending" : "En attente", bookings.filter((item) => item.status === "pending").length],
        ["active", isArabic ? "نشطة" : isEnglish ? "Active" : "En cours", bookings.filter((item) => ["accepted", "checked_in"].includes(item.status)).length],
        ["completed", isArabic ? "مكتملة" : isEnglish ? "Completed" : "Terminées", bookings.filter((item) => item.status === "checked_out").length],
        ["closed", isArabic ? "مغلقة" : isEnglish ? "Closed" : "Clôturées", bookings.filter((item) => ["cancelled", "rejected"].includes(item.status)).length]
      ].map(([value, label, count]) => (
        <button key={value} type="button" className={bookingFilter === value ? "active" : ""} aria-pressed={bookingFilter === value} onClick={() => setBookingFilter(value)}>
          {label}<span>{count}</span>
        </button>
      ))}
    </div>
  );
  const [editingHotel, setEditingHotel] = useState(false);
  const [hotelEditDraft, setHotelEditDraft] = useState(emptyHotel);
  const [hotelDetailsDraft, setHotelDetailsDraft] = useState(emptyHotelDetails);
  const [editingRoomId, setEditingRoomId] = useState("");
  const [roomEditDraft, setRoomEditDraft] = useState({});
  const [seasonalRates, setSeasonalRates] = useState([]);
  const [seasonalRateDraft, setSeasonalRateDraft] = useState({ targetId: "", name: "", start_date: "", end_date: "", price_per_night: "" });

  async function refreshHotel(preferredHotelId = selectedHotelId) {
    if (!user || !supabase) {
      setHotel(null);
      setHotels([]);
      setSelectedHotelId("");
      setBookings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from("hotels")
      .select("*, hotel_room_types(*), hotel_rooms(*)")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true });
    if (loadError) {
      setError(loadError.message);
      setHotel(null);
      setHotels([]);
      setSelectedHotelId("");
    } else {
      const rows = data || [];
      const selected = rows.find((item) => item.id === preferredHotelId) || rows[0] || null;
      setHotels(rows);
      setHotel(selected);
      setSelectedHotelId(selected?.id || "");
      setCreatingHotel(false);
      setError("");
    }
    setLoading(false);
  }

  async function selectHotel(hotelId) {
    const selected = hotels.find((item) => item.id === hotelId) || null;
    setSelectedHotelId(hotelId || "");
    setHotel(selected);
    setBookings([]);
    setError("");
    if (hotelId) await refreshBookings(hotelId);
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
          setHotels([]);
          setSelectedHotelId("");
          setBookings([]);
          setLoading(false);
        }
        return;
      }
      if (active) setLoading(true);
      try {
        // Never leave the hotel workspace stuck on an empty loading panel if
        // the hotel tables are unavailable or the network request stalls.
        const hotelRequest = supabase
          .from("hotels")
          .select("*, hotel_room_types(*), hotel_rooms(*)")
          .eq("owner_id", user.id)
          .order("created_at", { ascending: true });
        let timeoutId;
        const timeout = new Promise((resolve) => {
          timeoutId = window.setTimeout(() => resolve({
            data: null,
            error: new Error(lang === "ar"
              ? "تحميل الفنادق تأخر. تحقق من الاتصال وقاعدة البيانات ثم أعد المحاولة."
              : lang === "en"
                ? "Hotel loading timed out. Check your connection and database, then try again."
                : "Le chargement des hôtels a expiré. Vérifiez la connexion et la base de données, puis réessayez.")
          }), 12000);
        });
        const { data, error: loadError } = await Promise.race([hotelRequest, timeout]);
        window.clearTimeout(timeoutId);
        if (!active) return;
        if (loadError) {
          setError(loadError.message || "Impossible de charger vos hôtels.");
          setHotel(null);
          setHotels([]);
          setSelectedHotelId("");
          setBookings([]);
        } else {
          const rows = data || [];
          const selected = rows.find((item) => item.id === preferredHotelId) || rows[0] || null;
          setHotels(rows);
          setHotel(selected);
          setSelectedHotelId(selected?.id || "");
          setError("");
          if (selected) {
            const { data: bookingRows, error: bookingError } = await supabase
              .from("hotel_bookings")
              .select("*")
              .eq("hotel_id", selected.id)
              .order("created_at", { ascending: false });
            if (!active) return;
            if (bookingError) setError(bookingError.message);
            else setBookings(bookingRows || []);
          } else setBookings([]);
        }
      } catch (loadException) {
        if (!active) return;
        setError(loadException?.message || "Une erreur inattendue a empêché le chargement des hôtels.");
        setHotel(null);
        setHotels([]);
        setSelectedHotelId("");
        setBookings([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [supabase, user?.id, preferredHotelId]);

  async function createHotel(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!user) {
      setError(lang === "ar" ? "سجّل الدخول أولاً لإضافة الفندق." : lang === "fr" ? "Connectez-vous pour ajouter votre hôtel." : "Please sign in before adding your hotel.");
      return;
    }
    if (!supabase) {
      setError(lang === "ar" ? "الاتصال بقاعدة البيانات غير متاح. حدّث الصفحة وحاول مجدداً." : lang === "fr" ? "La connexion à la base de données est indisponible. Actualisez la page et réessayez." : "Database connection is unavailable. Refresh the page and try again.");
      return;
    }
    if (!hotelDraft.name.trim() || !hotelDraft.address.trim() || !hotelDraft.city.trim() || !hotelDraft.country.trim() || !hotelDraft.currency) {
      setError(lang === "ar" ? "عمر جميع المعلومات الإلزامية، بما فيها البلد والعملة." : lang === "fr" ? "Veuillez remplir tous les champs obligatoires, y compris le pays et la devise." : "Complete all required fields, including country and currency.");
      return;
    }
    setSaving(true);
    try {
      const { data: createdHotel, error: insertError } = await supabase.from("hotels").insert({
        ...hotelDraft,
        owner_id: user.id,
        name: hotelDraft.name.trim(),
        address: hotelDraft.address.trim(),
        city: hotelDraft.city.trim(),
        country: hotelDraft.country.trim(),
        metadata: detailsToMetadata(hotelDetailsDraft)
      }).select("id").single();
      if (insertError) throw insertError;
      setNotice(t.hotelCreatedPending || "Hotel submitted for verification.");
      setHotelDraft(emptyHotel);
      await refreshHotel(createdHotel.id);
    } catch (err) {
      setError(err?.message || "Could not create hotel.");
    } finally {
      setSaving(false);
    }
  }

  function beginHotelEdit() {
    setHotelDetailsDraft(detailsFromMetadata(hotel?.metadata || {}));
    setHotelEditDraft({
      name: hotel?.name || "",
      description: hotel?.description || "",
      address: hotel?.address || "",
      city: hotel?.city || "",
      country: hotel?.country || "",
      contact_name: hotel?.contact_name || "",
      phone: hotel?.phone || "",
      email: hotel?.email || "",
      currency: hotel?.currency || currencyForCountry(hotel?.country),
      category: hotel?.category || "hotel",
      room_management_mode: hotel?.room_management_mode || "room_types",
      booking_mode: hotel?.booking_mode || "request_to_book"
    });
    setEditingHotel(true);
    setError("");
    setNotice("");
  }

  async function saveHotelDetails(event) {
    event.preventDefault();
    if (!hotel || !user) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data, error: updateError } = await supabase
        .from("hotels")
        .update({
          name: hotelEditDraft.name.trim(),
          description: hotelEditDraft.description.trim() || null,
          address: hotelEditDraft.address.trim(),
          city: hotelEditDraft.city.trim(),
          country: hotelEditDraft.country.trim(),
          contact_name: hotelEditDraft.contact_name.trim() || null,
          phone: hotelEditDraft.phone.trim() || null,
          email: hotelEditDraft.email.trim() || null,
          currency: hotelEditDraft.currency,
          category: hotelEditDraft.category,
          room_management_mode: hotelEditDraft.room_management_mode,
          booking_mode: hotelEditDraft.booking_mode,
          metadata: detailsToMetadata(hotelDetailsDraft, hotel.metadata || {})
        })
        .eq("id", hotel.id)
        .eq("owner_id", user.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      setHotel((current) => ({ ...current, ...data }));
      setHotels((current) => current.map((item) => item.id === data.id ? { ...item, ...data } : item));
      setEditingHotel(false);
      setNotice(lang === "ar" ? "تم تحديث المنشور بنجاح." : lang === "fr" ? "Annonce mise à jour." : "Listing updated.");
    } catch (err) {
      setError(err?.message || "Could not update hotel listing.");
    } finally {
      setSaving(false);
    }
  }

  async function addHotelPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!hotel || !file) return;
    const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
    const extension = extensions[file.type];
    if (!extension) {
      setError(lang === "ar" ? "استعمل صورة JPG أو PNG أو WEBP." : "Use a JPG, PNG or WEBP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError(lang === "ar" ? "حجم الصورة يتجاوز 10 ميغابايت." : "Image must be 10 MB or smaller.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const objectPath = `${user.id}/hotels/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("locahome-media").upload(objectPath, file, {
        cacheControl: "3600", contentType: file.type, upsert: false
      });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage.from("locahome-media").getPublicUrl(objectPath);
      const value = publicData.publicUrl;
      const metadata = hotel.metadata && typeof hotel.metadata === "object" ? hotel.metadata : {};
      const photos = Array.isArray(metadata.photos) ? metadata.photos : [];
      const { data, error: updateError } = await supabase
        .from("hotels")
        .update({ metadata: { ...metadata, photos: [...photos, value], main_image_url: metadata.main_image_url || value } })
        .eq("id", hotel.id)
        .eq("owner_id", user.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      setHotel((current) => ({ ...current, ...data }));
      setNotice(lang === "ar" ? "تمت إضافة الصورة." : lang === "fr" ? "Photo ajoutée." : "Photo added.");
    } catch (err) {
      setError(err?.message || "Could not add photo.");
    } finally {
      setSaving(false);
    }
  }

  async function removeHotelPhoto(photoUrl) {
    if (!hotel || !user) return;
    const metadata = hotel.metadata && typeof hotel.metadata === "object" ? hotel.metadata : {};
    const photos = (Array.isArray(metadata.photos) ? metadata.photos : []).filter((url) => url !== photoUrl);
    const nextMain = metadata.main_image_url === photoUrl ? (photos[0] || null) : metadata.main_image_url;
    setSaving(true);
    setError("");
    try {
      const { data, error: updateError } = await supabase
        .from("hotels")
        .update({ metadata: { ...metadata, photos, main_image_url: nextMain } })
        .eq("id", hotel.id)
        .eq("owner_id", user.id)
        .select("*")
        .single();
      if (updateError) throw updateError;
      setHotel((current) => ({ ...current, ...data }));
      setNotice(lang === "ar" ? "تم حذف الصورة من المنشور." : lang === "fr" ? "Photo retirée de l'annonce." : "Photo removed from listing.");
    } catch (err) {
      setError(err?.message || "Could not remove photo.");
    } finally {
      setSaving(false);
    }
  }

  async function addRoomPhotos(table, room, event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!hotel || !files.length) return;
    const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
    if (files.some((file) => !extensions[file.type] || file.size > 10 * 1024 * 1024)) {
      setError(lang === "ar" ? "استعمل صور JPG أو PNG أو WEBP، بحد أقصى 10 ميغابايت للصورة." : "Use JPG, PNG or WEBP images up to 10 MB each.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const objectPath = `${user.id}/hotels/${hotel.id}/${table}/${room.id}/${crypto.randomUUID()}.${extensions[file.type]}`;
        const { error: uploadError } = await supabase.storage.from("locahome-media").upload(objectPath, file, {
          cacheControl: "3600", contentType: file.type, upsert: false
        });
        if (uploadError) throw uploadError;
        uploadedUrls.push(supabase.storage.from("locahome-media").getPublicUrl(objectPath).data.publicUrl);
      }
      const photos = [...(Array.isArray(room.photos) ? room.photos : []), ...uploadedUrls];
      const { error: updateError } = await supabase.from(table)
        .update({ photos })
        .eq("id", room.id)
        .eq("hotel_id", hotel.id);
      if (updateError) throw updateError;
      setHotel((current) => ({
        ...current,
        [table]: (current?.[table] || []).map((item) => item.id === room.id ? { ...item, photos } : item)
      }));
      setNotice(lang === "ar" ? "تمت إضافة صور الغرفة." : lang === "fr" ? "Photos de la chambre ajoutées." : "Room photos added.");
    } catch (err) {
      setError(err?.message || "Could not upload room photos.");
    } finally {
      setSaving(false);
    }
  }

  async function removeRoomPhoto(table, room, photoUrl) {
    if (!hotel) return;
    const photos = (Array.isArray(room.photos) ? room.photos : []).filter((url) => url !== photoUrl);
    setSaving(true);
    setError("");
    try {
      const { error: updateError } = await supabase.from(table)
        .update({ photos })
        .eq("id", room.id)
        .eq("hotel_id", hotel.id);
      if (updateError) throw updateError;
      setHotel((current) => ({
        ...current,
        [table]: (current?.[table] || []).map((item) => item.id === room.id ? { ...item, photos } : item)
      }));
      setNotice(lang === "ar" ? "تم حذف الصورة من الغرفة." : lang === "fr" ? "Photo retirée de la chambre." : "Room photo removed.");
    } catch (err) {
      setError(err?.message || "Could not remove room photo.");
    } finally {
      setSaving(false);
    }
  }

  async function updateRoomPrice(table, room) {
    const label = lang === "ar" ? "الثمن الجديد" : lang === "fr" ? "Nouveau prix" : "New price";
    const value = window.prompt(label, String(room.price_per_night ?? ""));
    if (value === null) return;
    const price = Number(value);
    if (!Number.isFinite(price) || price <= 0) {
      setError(lang === "ar" ? "أدخل ثمناً صحيحاً." : "Enter a valid price.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { error: updateError } = await supabase.from(table)
        .update({ price_per_night: price })
        .eq("id", room.id)
        .eq(table === "hotel_room_types" ? "hotel_id" : "hotel_id", hotel.id);
      if (updateError) throw updateError;
      setNotice(lang === "ar" ? "تم تحديث الثمن." : lang === "fr" ? "Prix mis à jour." : "Price updated.");
      await refreshHotel();
    } catch (err) {
      setError(err?.message || "Could not update price.");
    } finally {
      setSaving(false);
    }
  }

  function beginRoomEdit(table, room) {
    setEditingRoomId(`${table}:${room.id}`);
    setRoomEditDraft({
      name: room.name || "",
      room_number: room.room_number || "",
      description: room.description || "",
      capacity: String(room.capacity ?? 2),
      beds: String(room.beds ?? 1),
      price_per_night: String(room.price_per_night ?? ""),
      total_rooms: String(room.total_rooms ?? 1)
    });
    setError("");
    setNotice("");
  }

  async function saveRoomEdit(event, table, room) {
    event.preventDefault();
    if (!hotel || !user) return;
    const capacity = Number(roomEditDraft.capacity);
    const beds = Number(roomEditDraft.beds);
    const price = Number(roomEditDraft.price_per_night);
    const quantity = Number(roomEditDraft.total_rooms);
    if (!Number.isInteger(capacity) || capacity < 1 || !Number.isInteger(beds) || beds < 1 || !Number.isFinite(price) || price <= 0
      || (table === "hotel_room_types" && (!Number.isInteger(quantity) || quantity < 1))) {
      setError(lang === "ar" ? "راجع السعة والأسِرّة والثمن وعدد الغرف." : lang === "fr" ? "Vérifiez la capacité, les lits, le prix et la quantité." : "Check capacity, beds, price and room quantity.");
      return;
    }
    const values = {
      description: roomEditDraft.description.trim() || null,
      capacity, beds, price_per_night: price
    };
    if (table === "hotel_room_types") {
      values.name = roomEditDraft.name.trim();
      values.total_rooms = quantity;
    } else {
      values.room_number = roomEditDraft.room_number.trim();
    }
    if ((table === "hotel_room_types" && !values.name) || (table === "hotel_rooms" && !values.room_number)) {
      setError(lang === "ar" ? "الاسم أو رقم الغرفة إجباري." : "A room name or number is required.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (table === "hotel_room_types") {
        const { data: bookingsForType, error: bookingsError } = await supabase
          .from("hotel_bookings")
          .select("num_rooms")
          .eq("room_type_id", room.id)
          .in("status", ["pending", "accepted", "checked_in"]);
        if (bookingsError) throw bookingsError;
        const reserved = (bookingsForType || []).reduce((sum, item) => sum + Number(item.num_rooms || 0), 0);
        if (quantity < reserved) throw new Error(lang === "ar" ? "مايمكنش تنقص عدد الغرف على الحجوزات الموجودة." : "Room quantity cannot be lower than existing active reservations.");
      }
      const { error: updateError } = await supabase.from(table)
        .update(values)
        .eq("id", room.id)
        .eq("hotel_id", hotel.id);
      if (updateError) throw updateError;
      setEditingRoomId("");
      setNotice(lang === "ar" ? "تحدّثات معلومات الغرفة." : lang === "fr" ? "Les détails de la chambre ont été mis à jour." : "Room details updated.");
      await refreshHotel();
    } catch (err) {
      setError(err?.message || "Could not update room details.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleIndividualRoomStatus(room) {
    if (!hotel) return;
    const nextStatus = room.status === "available" ? "maintenance" : "available";
    setSaving(true);
    setError("");
    try {
      const { error: updateError } = await supabase.from("hotel_rooms")
        .update({ status: nextStatus })
        .eq("id", room.id)
        .eq("hotel_id", hotel.id);
      if (updateError) throw updateError;
      setNotice(nextStatus === "available"
        ? (lang === "ar" ? "الغرفة ولات متاحة للحجز." : lang === "fr" ? "Chambre remise en disponibilité." : "Room is available again.")
        : (lang === "ar" ? "توقّف الحجز على هاد الغرفة مؤقتاً." : lang === "fr" ? "Chambre mise en maintenance." : "Room moved to maintenance."));
      await refreshHotel();
    } catch (err) {
      setError(err?.message || "Could not update room status.");
    } finally {
      setSaving(false);
    }
  }

  async function saveSeasonalRate(event) {
    event.preventDefault();
    if (!hotel) return;
    const target = seasonalRateDraft.targetId;
    const roomType = (hotel.hotel_room_types || []).find((item) => item.id === target);
    const individualRoom = (hotel.hotel_rooms || []).find((item) => item.id === target);
    const price = Number(seasonalRateDraft.price_per_night);
    if ((!roomType && !individualRoom) || !seasonalRateDraft.name.trim()
      || !seasonalRateDraft.start_date || !seasonalRateDraft.end_date
      || seasonalRateDraft.end_date <= seasonalRateDraft.start_date
      || !Number.isFinite(price) || price <= 0) {
      setError(lang === "ar" ? "عمر معلومات الموسم والثمن والتواريخ بشكل صحيح." : lang === "fr" ? "Renseignez le nom, les dates et un prix valide." : "Enter a name, valid date range and nightly price.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: insertError } = await supabase.from("hotel_seasonal_rates").insert({
        hotel_id: hotel.id,
        room_type_id: roomType?.id || null,
        hotel_room_id: individualRoom?.id || null,
        name: seasonalRateDraft.name.trim(),
        start_date: seasonalRateDraft.start_date,
        end_date: seasonalRateDraft.end_date,
        price_per_night: price
      });
      if (insertError) throw insertError;
      setSeasonalRateDraft({ targetId: "", name: "", start_date: "", end_date: "", price_per_night: "" });
      const { data } = await supabase.from("hotel_seasonal_rates").select("*").eq("hotel_id", hotel.id).order("start_date", { ascending: true });
      setSeasonalRates(data || []);
      setNotice(lang === "ar" ? "تسجّل الثمن الموسمي، وغادي يتحسب تلقائياً فالحجوزات الجديدة." : lang === "fr" ? "Tarif saisonnier enregistré et appliqué aux nouvelles réservations." : "Seasonal rate saved and applied automatically to new bookings.");
    } catch (err) {
      setError(err?.message || "Could not save seasonal rate. Check that its dates do not overlap another rate for the same room.");
    } finally {
      setSaving(false);
    }
  }

  async function updateSeasonalRate(rate, values) {
    if (!hotel) return;
    setSaving(true);
    setError("");
    try {
      const { error: updateError } = await supabase.from("hotel_seasonal_rates")
        .update(values)
        .eq("id", rate.id)
        .eq("hotel_id", hotel.id);
      if (updateError) throw updateError;
      const { data } = await supabase.from("hotel_seasonal_rates").select("*").eq("hotel_id", hotel.id).order("start_date", { ascending: true });
      setSeasonalRates(data || []);
      setNotice(lang === "ar" ? "تحدّث الموسم." : lang === "fr" ? "Période tarifaire mise à jour." : "Seasonal rate updated.");
    } catch (err) {
      setError(err?.message || "Could not update seasonal rate.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteSeasonalRate(rate) {
    if (!hotel) return;
    setSaving(true);
    setError("");
    try {
      const { error: deleteError } = await supabase.from("hotel_seasonal_rates")
        .delete()
        .eq("id", rate.id)
        .eq("hotel_id", hotel.id);
      if (deleteError) throw deleteError;
      setSeasonalRates((current) => current.filter((item) => item.id !== rate.id));
      setNotice(lang === "ar" ? "تحذف الموسم." : lang === "fr" ? "Période tarifaire supprimée." : "Seasonal rate deleted.");
    } catch (err) {
      setError(err?.message || "Could not delete seasonal rate.");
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

  useEffect(() => {
    let active = true;
    async function loadSeasonalRates() {
      if (!hotel?.id || !supabase) {
        setSeasonalRates([]);
        return;
      }
      const { data, error: ratesError } = await supabase
        .from("hotel_seasonal_rates")
        .select("*")
        .eq("hotel_id", hotel.id)
        .order("start_date", { ascending: true });
      if (!active) return;
      if (ratesError) setError(ratesError.message);
      else setSeasonalRates(data || []);
    }
    loadSeasonalRates();
    return () => { active = false; };
  }, [hotel?.id, supabase]);

  useEffect(() => {
    if (!hotel?.id || !supabase) return undefined;
    let active = true;
    const refresh = async () => {
      const { data, error: bookingError } = await supabase
        .from("hotel_bookings")
        .select("*")
        .eq("hotel_id", hotel.id)
        .order("created_at", { ascending: false });
      if (!active) return;
      if (bookingError) setError(bookingError.message);
      else setBookings(data || []);
    };
    const channel = supabase
      .channel(`locahome-hotel-owner-bookings-${hotel.id}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "hotel_bookings",
        filter: `hotel_id=eq.${hotel.id}`
      }, refresh)
      .subscribe();
    // Polling remains as a fallback if a browser or network drops Realtime.
    const timer = window.setInterval(refresh, 20000);
    return () => {
      active = false;
      window.clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [hotel?.id, supabase]);

  async function updateBooking(bookingId, action) {
    setBookingBusyId(bookingId);
    setError("");
    setNotice("");
    try {
      const { data: actionResult, error: actionError } = action === "cancel"
        ? await supabase.rpc("cancel_hotel_booking", { p_booking_id: bookingId })
        : action === "check_in" || action === "check_out"
          ? await supabase.rpc("update_hotel_booking_stay_status", {
              p_booking_id: bookingId,
              p_new_status: action === "check_in" ? "checked_in" : "checked_out"
            })
          : await supabase.rpc("respond_to_hotel_booking", { p_booking_id: bookingId, p_decision: action });
      if (actionError) throw actionError;
      if (action !== "cancel" && action !== "check_in" && action !== "check_out" && actionResult === false) {
        setNotice(lang === "ar" ? "انتهت صلاحية الطلب ولم يعد بالإمكان قبوله." : lang === "en" ? "This request expired and can no longer be accepted." : "Cette demande a expiré et ne peut plus être acceptée.");
      } else {
        setNotice(action === "check_in"
          ? (lang === "ar" ? "تم تسجيل دخول النزيل." : lang === "fr" ? "Arrivée du client enregistrée." : "Guest checked in.")
          : action === "check_out"
            ? (lang === "ar" ? "تم تسجيل مغادرة النزيل." : lang === "fr" ? "Départ du client enregistré." : "Guest checked out.")
            : (t.bookingUpdated || "Booking updated."));
      }
      await refreshBookings(hotel.id);
    } catch (err) {
      setError(err?.message || "Could not update booking.");
    } finally {
      setBookingBusyId("");
    }
  }

  if (!user) {
    return (
      <section className="hotel-owner-dashboard" id="hotel-owner-dashboard">
        <div className="hotel-owner-form" role="status">
          <h3>{lang === "ar" ? "خاصك تدخل للحساب ديالك" : lang === "en" ? "Sign in to add your hotel" : "Connectez-vous pour ajouter votre hôtel"}</h3>
          <p>{lang === "ar" ? "جلسة الدخول ما وصلاتش لصفحة إدارة الفنادق. خرج من الحساب ودخل من جديد، أو افتح الملف الشخصي." : lang === "en" ? "Your sign-in session is not available in the hotel workspace. Please sign in again from your profile." : "Votre session n’est pas disponible dans l’espace hôtelier. Reconnectez-vous depuis votre profil."}</p>
        </div>
      </section>
    );
  }

  if (bookingsOnly) {
    const isArabic = lang === "ar";
    const isEnglish = lang === "en";
    return (
      <section className="hotel-owner-dashboard hotel-reservations-inbox" aria-labelledby="hotel-reservations-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{isArabic ? "حجوزات الفندق" : isEnglish ? "HOTEL BOOKINGS" : "RÉSERVATIONS HÔTELIÈRES"}</p>
            <h3 id="hotel-reservations-heading">{isArabic ? "طلبات حجز الفندق" : isEnglish ? "Hotel reservation requests" : "Demandes de réservation hôtel"}</h3>
            {hotels.length > 1 && <label className="hotel-booking-hotel-select">{isArabic ? "الفندق" : isEnglish ? "Hotel" : "Hôtel"}
              <select value={selectedHotelId} onChange={(event) => selectHotel(event.target.value)}>
                {hotels.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.city}</option>)}
              </select>
            </label>}
            {hotel && <p>{hotel.name} · {hotel.city}</p>}
          </div>
          <button type="button" className="secondary" onClick={() => hotel?.id && refreshBookings(hotel.id)} disabled={loading}>
            {isArabic ? "تحديث" : isEnglish ? "Refresh" : "Actualiser"}
          </button>
        </div>
        {loading && <p role="status">{t.loading || "Loading..."}</p>}
        {error && <p className="hotel-feedback error" role="alert">{error}</p>}
        {notice && <p className="hotel-feedback success" role="status">{notice}</p>}
        {!loading && !hotel && <p className="hotel-feedback">{isArabic ? "مازال ما سجلتيش فندق. دخل لصفحة «فندقي» باش تنشئ المؤسسة وتضيف الغرف." : isEnglish ? "No hotel profile yet. Open My hotel to create your property and add rooms." : "Aucun hôtel enregistré. Ouvrez « Mon hôtel » pour créer votre établissement et ajouter des chambres."}</p>}
        {!loading && hotel && bookings.length === 0 && <p className="hotel-feedback">{t.noReservations || (isArabic ? "لا توجد حجوزات فندقية حالياً." : "No hotel reservations yet.")}</p>}
        {hotel && bookings.length > 0 && (
          <>
            {renderBookingFilters(isArabic, isEnglish)}
            {filteredHotelBookings.length === 0 ? (
              <p className="hotel-feedback">{isArabic ? "ما كايناش حجوزات فهاد التصنيف." : isEnglish ? "No reservations in this filter." : "Aucune réservation dans ce filtre."}</p>
            ) : (
          <div className="hotel-owner-bookings">
            {filteredHotelBookings.map((booking) => (
              <article className="hotel-owner-booking" key={booking.id}>
                <div>
                  <strong>{booking.check_in} → {booking.check_out}</strong>
                  <p>{booking.num_adults} {t.guests || "guests"} · {booking.num_rooms} {t.rooms || "rooms"} · {booking.total_price} {booking.currency}</p>
                  <small>{booking.guest_id.slice(0, 8)} · {(t.bookingStatusLabels?.[booking.status] || booking.status)}</small>
                </div>
                <div className="hotel-booking-actions">
                  {booking.status === "pending" && (
                    <>
                      <button type="button" className="primary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "accept")}>{t.accept || (isArabic ? "قبول" : "Accept")}</button>
                      <button type="button" className="secondary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "reject")}>{t.reject || (isArabic ? "رفض" : "Reject")}</button>
                    </>
                  )}
                  {booking.status === "accepted" && booking.check_in <= localDateString() && <button type="button" className="primary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "check_in")}>{isArabic ? "تسجيل الدخول" : isEnglish ? "Check in" : "Enregistrer l’arrivée"}</button>}
                  {booking.status === "checked_in" && booking.check_out <= localDateString() && <button type="button" className="primary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "check_out")}>{isArabic ? "تسجيل المغادرة" : isEnglish ? "Check out" : "Enregistrer le départ"}</button>}
                      {booking.status === "accepted" && <button type="button" className="secondary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "cancel")}>{t.cancel || "Cancel"}</button>}
                </div>
              </article>
            ))}
          </div>
            )}
          </>
        )}
      </section>
    );
  }

  return (
    <section className="hotel-owner-dashboard" id="hotel-owner-dashboard">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t.hotelDashboard || "Hotel management"}</p>
          <h2>{t.hotelOwnerPathwayTitle || "Manage my hotel"}</h2>
        </div>
      </div>
      {loading && (
        <p className="hotel-feedback" role="status" style={{ color: "#29382f", background: "#f0f8f4", padding: "12px 14px", borderRadius: 12 }}>
          {lang === "ar" ? "كنتحققو من الفنادق المسجلة… تقدر تعمر استمارة فندقك دابا." : lang === "en" ? "Checking existing hotels… You can complete the hotel form now." : "Vérification des hôtels existants… Vous pouvez remplir le formulaire maintenant."}
        </p>
      )}
      {error && <p className="hotel-feedback error" role="alert" style={{ color: "#8b2f25", background: "#fff3f0" }}>{error}</p>}
      {notice && <p className="hotel-feedback success" role="status">{notice}</p>}

      {(!hotel || creatingHotel) && (
        <form className="hotel-owner-form" onSubmit={createHotel}>
          <h3>{creatingHotel ? (t.addAnotherHotel || "Add another hotel") : (t.createHotelProfile || "Create your hotel profile")}</h3>
          <label>{t.name || "Hotel name"}<input required value={hotelDraft.name} onChange={(e) => setHotelDraft({ ...hotelDraft, name: e.target.value })} /></label>
          <label>{t.description || "Description"}<textarea value={hotelDraft.description} onChange={(e) => setHotelDraft({ ...hotelDraft, description: e.target.value })} /></label>
          <label>{t.address || "Address"}<input required value={hotelDraft.address} onChange={(e) => setHotelDraft({ ...hotelDraft, address: e.target.value })} /></label>
          <div className="hotel-owner-grid">
            <label>{t.city || "City"}<input required value={hotelDraft.city} onChange={(e) => setHotelDraft({ ...hotelDraft, city: e.target.value })} /></label>
            <label>{t.country || "Country"}<input required autoComplete="country-name" value={hotelDraft.country} onChange={(e) => setHotelDraft((current) => ({ ...current, country: e.target.value, currency: currencyForCountry(e.target.value) }))} /></label>
            <label>{t.currency || "Currency"}<select required value={hotelDraft.currency} onChange={(e) => setHotelDraft({ ...hotelDraft, currency: e.target.value })}><option value="">{t.selectCurrency || "Select currency"}</option>{SUPPORTED_CURRENCIES.map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
            <label>{t.hotelCategory || "Category"}<select value={hotelDraft.category} onChange={(e) => setHotelDraft({ ...hotelDraft, category: e.target.value })}><option value="hotel">Hotel</option><option value="riad">Riad</option><option value="guesthouse">Guest house</option><option value="resort">Resort</option><option value="boutique_hotel">Boutique hotel</option><option value="serviced_apartment">Serviced apartment</option></select></label>
            <label>{t.roomManagementMode || "Room management"}<select value={hotelDraft.room_management_mode} onChange={(e) => setHotelDraft({ ...hotelDraft, room_management_mode: e.target.value })}><option value="room_types">{t.roomTypes || "Room types"}</option><option value="individual_rooms">{t.individualRooms || "Individual rooms"}</option></select></label>
            <label>{t.bookingMode || "Booking mode"}<select value={hotelDraft.booking_mode} onChange={(e) => setHotelDraft({ ...hotelDraft, booking_mode: e.target.value })}><option value="request_to_book">{t.requestToBook || "Request to book"}</option><option value="instant">{t.instantBooking || "Instant booking"}</option><option value="both">{t.bothBookingModes || "Both"}</option></select></label>
            <label>{lang === "ar" ? "اسم جهة الاتصال (اختياري)" : lang === "fr" ? "Nom du contact (facultatif)" : "Contact name (optional)"}<input autoComplete="name" value={hotelDraft.contact_name} onChange={(e) => setHotelDraft({ ...hotelDraft, contact_name: e.target.value })} /></label>
            <label>{lang === "ar" ? "الهاتف (اختياري)" : lang === "fr" ? "Téléphone (facultatif)" : "Phone (optional)"}<input type="tel" autoComplete="tel" value={hotelDraft.phone} onChange={(e) => setHotelDraft({ ...hotelDraft, phone: e.target.value })} /></label>
            <label>{lang === "ar" ? "البريد الإلكتروني (اختياري)" : lang === "fr" ? "E-mail (facultatif)" : "Email (optional)"}<input type="email" autoComplete="email" value={hotelDraft.email} onChange={(e) => setHotelDraft({ ...hotelDraft, email: e.target.value })} /></label>
            </div>
          <section className="hotel-owner-form hotel-details-extra">
            <h4>{lang === "ar" ? "تفاصيل الإقامة والخدمات" : lang === "fr" ? "Détails du séjour et services" : "Stay details & services"}</h4>
            <div className="hotel-owner-grid">
              <label>{lang === "ar" ? "تصنيف النجوم" : lang === "fr" ? "Classement (étoiles)" : "Star rating"}<select value={hotelDetailsDraft.star_rating} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, star_rating: e.target.value })}><option value="0">0</option>{[1,2,3,4,5].map((n) => <option key={n} value={String(n)}>{n} ★</option>)}</select></label>
              <label>{lang === "ar" ? "وقت الدخول" : lang === "fr" ? "Heure d’arrivée" : "Check-in time"}<input type="time" value={hotelDetailsDraft.check_in_time} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, check_in_time: e.target.value })} /></label>
              <label>{lang === "ar" ? "وقت المغادرة" : lang === "fr" ? "Heure de départ" : "Check-out time"}<input type="time" value={hotelDetailsDraft.check_out_time} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, check_out_time: e.target.value })} /></label>
              <label>{lang === "ar" ? "سياسة الإلغاء" : lang === "fr" ? "Politique d’annulation" : "Cancellation policy"}<select value={hotelDetailsDraft.cancellation_policy} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, cancellation_policy: e.target.value })}><option value="flexible">Flexible</option><option value="moderate">Moderate</option><option value="strict">Strict</option></select></label>
            </div>
            <label>{lang === "ar" ? "التجهيزات والخدمات (بفواصل)" : lang === "fr" ? "Équipements et services (séparés par des virgules)" : "Amenities & facilities (comma separated)"}<input value={hotelDetailsDraft.amenities_text} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, amenities_text: e.target.value })} placeholder="Wi-Fi, climatisation, terrasse, spa..." /></label>
            <div className="hotel-owner-grid hotel-feature-checks">
              {[[ "wifi", "Wi-Fi" ], [ "breakfast_included", lang === "ar" ? "الفطور مشمول" : "Breakfast included" ], [ "pool", lang === "ar" ? "مسبح" : "Pool" ], [ "parking", lang === "ar" ? "موقف سيارات" : "Parking" ], [ "restaurant", lang === "ar" ? "مطعم" : "Restaurant" ], [ "airport_transfer", lang === "ar" ? "نقل من المطار" : "Airport transfer" ], [ "pets_allowed", lang === "ar" ? "الحيوانات مسموحة" : "Pets allowed" ], [ "smoking_allowed", lang === "ar" ? "التدخين مسموح" : "Smoking allowed" ], [ "reception_24h", lang === "ar" ? "استقبال 24/24" : "24-hour reception" ]].map(([key, label]) => <label className="hotel-feature-check" key={key}><input type="checkbox" checked={Boolean(hotelDetailsDraft[key])} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, [key]: e.target.checked })} /> {label}</label>)}
            </div>
            <label>{lang === "ar" ? "قواعد الإقامة وملاحظات إضافية" : lang === "fr" ? "Règles du séjour et notes" : "House rules & additional notes"}<textarea rows="3" value={hotelDetailsDraft.house_rules} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, house_rules: e.target.value })} /></label>
          </section>
          <div className="hotel-owner-form-actions">
            <button className="primary" type="submit" disabled={saving}>{saving ? (t.processing || "Saving...") : (t.createHotel || "Submit hotel")}</button>
            {hotel && <button className="secondary" type="button" onClick={() => setCreatingHotel(false)}>{t.cancel || "Cancel"}</button>}
          </div>
        </form>
      )}

      {!loading && hotel && !creatingHotel && (
        <>
          <div className="hotel-owner-form hotel-selector">
            {hotels.length > 1 && <label>{t.selectHotel || (lang === "ar" ? "اختر الفندق" : lang === "fr" ? "Choisir un hôtel" : "Select a hotel")}
              <select value={selectedHotelId} onChange={(event) => selectHotel(event.target.value)}>
                {hotels.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.city}, {item.country}</option>)}
              </select>
            </label>}
            <button type="button" className="secondary" onClick={() => { setHotelDraft(emptyHotel); setCreatingHotel(true); setEditingHotel(false); }}>{t.addAnotherHotel || (lang === "ar" ? "إضافة فندق آخر" : lang === "fr" ? "Ajouter un autre hôtel" : "Add another hotel")}</button>
          </div>
          <div className="hotel-owner-summary">
            <div><h3>{hotel.name}</h3><p>{hotel.city}, {hotel.country} · {hotel.currency}</p></div>
            <span className={"hotel-status " + hotel.verification_status}>{hotel.verification_status}</span>
          </div>
          <div className="hotel-owner-stats" aria-label={lang === "ar" ? "ملخص الأداء" : lang === "en" ? "Performance overview" : "Vue d’ensemble"}>
            <div><span>{lang === "ar" ? "طلبات معلقة" : lang === "en" ? "Pending requests" : "Demandes en attente"}</span><strong>{bookings.filter((item) => item.status === "pending").length}</strong></div>
            <div><span>{lang === "ar" ? "حجوزات مؤكدة" : lang === "en" ? "Confirmed stays" : "Séjours confirmés"}</span><strong>{bookings.filter((item) => item.status === "accepted" || item.status === "checked_in").length}</strong></div>
            <div><span>{lang === "ar" ? "مجموع الحجوزات المقبولة" : lang === "en" ? "Accepted booking value" : "Valeur des réservations acceptées"}</span><strong>{bookings.filter((item) => item.status === "accepted" || item.status === "checked_in" || item.status === "checked_out").reduce((sum, item) => sum + Number(item.total_price || 0), 0).toLocaleString()} {hotel.currency}</strong></div>
            <div><span>{lang === "ar" ? "الغرف المسجلة" : lang === "en" ? "Rooms listed" : "Chambres enregistrées"}</span><strong>{hotel.room_management_mode === "room_types" ? (hotel.hotel_room_types || []).reduce((sum, item) => sum + Number(item.total_rooms || 0), 0) : (hotel.hotel_rooms || []).length}</strong></div>
          </div>
          <div className="hotel-owner-form">
            <div className="section-heading">
              <h3>{lang === "ar" ? "تعديل المنشور" : lang === "fr" ? "Modifier l'annonce" : "Edit listing"}</h3>
              <button type="button" className="secondary" onClick={() => editingHotel ? setEditingHotel(false) : beginHotelEdit()}>
                {editingHotel ? (lang === "ar" ? "إغلاق" : "Close") : (lang === "ar" ? "تعديل المنشور" : lang === "fr" ? "Modifier" : "Edit listing")}
              </button>
            </div>
            {editingHotel && (
              <form className="hotel-owner-form" onSubmit={saveHotelDetails}>
                <label>{t.name || "Name"}<input required value={hotelEditDraft.name} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, name: e.target.value })} /></label>
                <label>{t.description || "Description"}<textarea value={hotelEditDraft.description} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, description: e.target.value })} /></label>
                <label>{t.address || "Address"}<input required value={hotelEditDraft.address} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, address: e.target.value })} /></label>
                <div className="hotel-owner-grid">
                  <label>{t.city || "City"}<input required value={hotelEditDraft.city} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, city: e.target.value })} /></label>
                  <label>{t.country || "Country"}<input required autoComplete="country-name" value={hotelEditDraft.country} onChange={(e) => setHotelEditDraft((current) => ({ ...current, country: e.target.value, currency: currencyForCountry(e.target.value) }))} /></label>
                  <label>{t.currency || "Currency"}<select required value={hotelEditDraft.currency} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, currency: e.target.value })}><option value="">{t.selectCurrency || "Select currency"}</option>{SUPPORTED_CURRENCIES.map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
                  <label>{t.hotelCategory || "Category"}<select value={hotelEditDraft.category} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, category: e.target.value })}><option value="hotel">Hotel</option><option value="riad">Riad</option><option value="guesthouse">Guest house</option><option value="resort">Resort</option><option value="boutique_hotel">Boutique hotel</option><option value="serviced_apartment">Serviced apartment</option></select></label>
                  <label>{t.bookingMode || "Booking mode"}<select value={hotelEditDraft.booking_mode} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, booking_mode: e.target.value })}><option value="request_to_book">{t.requestToBook || "Request to book"}</option><option value="instant">{t.instantBooking || "Instant booking"}</option><option value="both">{t.bothBookingModes || "Both"}</option></select></label>
                  <label>{lang === "ar" ? "اسم جهة الاتصال" : lang === "fr" ? "Nom du contact" : "Contact name"}<input autoComplete="name" value={hotelEditDraft.contact_name} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, contact_name: e.target.value })} /></label>
                  <label>{lang === "ar" ? "الهاتف" : lang === "fr" ? "Téléphone" : "Phone"}<input type="tel" autoComplete="tel" value={hotelEditDraft.phone} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, phone: e.target.value })} /></label>
                  <label>{lang === "ar" ? "البريد الإلكتروني" : lang === "fr" ? "E-mail" : "Email"}<input type="email" autoComplete="email" value={hotelEditDraft.email} onChange={(e) => setHotelEditDraft({ ...hotelEditDraft, email: e.target.value })} /></label>
                </div>
          <section className="hotel-owner-form hotel-details-extra">
            <h4>{lang === "ar" ? "تفاصيل الإقامة والخدمات" : lang === "fr" ? "Détails du séjour et services" : "Stay details & services"}</h4>
            <div className="hotel-owner-grid">
              <label>{lang === "ar" ? "تصنيف النجوم" : lang === "fr" ? "Classement (étoiles)" : "Star rating"}<select value={hotelDetailsDraft.star_rating} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, star_rating: e.target.value })}><option value="0">0</option>{[1,2,3,4,5].map((n) => <option key={n} value={String(n)}>{n} ★</option>)}</select></label>
              <label>{lang === "ar" ? "وقت الدخول" : lang === "fr" ? "Heure d’arrivée" : "Check-in time"}<input type="time" value={hotelDetailsDraft.check_in_time} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, check_in_time: e.target.value })} /></label>
              <label>{lang === "ar" ? "وقت المغادرة" : lang === "fr" ? "Heure de départ" : "Check-out time"}<input type="time" value={hotelDetailsDraft.check_out_time} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, check_out_time: e.target.value })} /></label>
              <label>{lang === "ar" ? "سياسة الإلغاء" : lang === "fr" ? "Politique d’annulation" : "Cancellation policy"}<select value={hotelDetailsDraft.cancellation_policy} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, cancellation_policy: e.target.value })}><option value="flexible">Flexible</option><option value="moderate">Moderate</option><option value="strict">Strict</option></select></label>
            </div>
            <label>{lang === "ar" ? "التجهيزات والخدمات (بفواصل)" : lang === "fr" ? "Équipements et services (séparés par des virgules)" : "Amenities & facilities (comma separated)"}<input value={hotelDetailsDraft.amenities_text} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, amenities_text: e.target.value })} placeholder="Wi-Fi, climatisation, terrasse, spa..." /></label>
            <div className="hotel-owner-grid hotel-feature-checks">
              {[[ "wifi", "Wi-Fi" ], [ "breakfast_included", lang === "ar" ? "الفطور مشمول" : "Breakfast included" ], [ "pool", lang === "ar" ? "مسبح" : "Pool" ], [ "parking", lang === "ar" ? "موقف سيارات" : "Parking" ], [ "restaurant", lang === "ar" ? "مطعم" : "Restaurant" ], [ "airport_transfer", lang === "ar" ? "نقل من المطار" : "Airport transfer" ], [ "pets_allowed", lang === "ar" ? "الحيوانات مسموحة" : "Pets allowed" ], [ "smoking_allowed", lang === "ar" ? "التدخين مسموح" : "Smoking allowed" ], [ "reception_24h", lang === "ar" ? "استقبال 24/24" : "24-hour reception" ]].map(([key, label]) => <label className="hotel-feature-check" key={key}><input type="checkbox" checked={Boolean(hotelDetailsDraft[key])} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, [key]: e.target.checked })} /> {label}</label>)}
            </div>
            <label>{lang === "ar" ? "قواعد الإقامة وملاحظات إضافية" : lang === "fr" ? "Règles du séjour et notes" : "House rules & additional notes"}<textarea rows="3" value={hotelDetailsDraft.house_rules} onChange={(e) => setHotelDetailsDraft({ ...hotelDetailsDraft, house_rules: e.target.value })} /></label>
          </section>
                <button className="primary" type="submit" disabled={saving}>{saving ? (t.processing || "Saving...") : (lang === "ar" ? "حفظ التعديلات" : lang === "fr" ? "Enregistrer" : "Save changes")}</button>
              </form>
            )}
            <h4>{lang === "ar" ? "صور المنشور" : lang === "fr" ? "Photos de l'annonce" : "Listing photos"}</h4>
            <label className="hotel-photo-upload">
              {lang === "ar" ? "إضافة صورة من الهاتف أو الحاسوب" : lang === "fr" ? "Ajouter une photo depuis votre appareil" : "Add a photo from your device"}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={addHotelPhoto} />
              <small>{lang === "ar" ? "JPG أو PNG أو WEBP، بحد أقصى 10 ميغابايت." : "JPG, PNG or WEBP · max 10 MB."}</small>
            </label>
            <div className="hotel-owner-photo-grid">
              {(Array.isArray(hotel.metadata?.photos) ? hotel.metadata.photos : []).map((url) => (
                <div key={url} className="hotel-owner-photo-item">
                  <img src={url} alt={hotel.name} loading="lazy" />
                  <button type="button" className="secondary" disabled={saving} onClick={() => removeHotelPhoto(url)}>{lang === "ar" ? "حذف" : lang === "fr" ? "Supprimer" : "Remove"}</button>
                </div>
              ))}
              {hotel.metadata?.main_image_url && !(hotel.metadata?.photos || []).includes(hotel.metadata.main_image_url) && (
                <div className="hotel-owner-photo-item">
                  <img src={hotel.metadata.main_image_url} alt={hotel.name} loading="lazy" />
                  <button type="button" className="secondary" disabled={saving} onClick={() => removeHotelPhoto(hotel.metadata.main_image_url)}>{lang === "ar" ? "حذف" : lang === "fr" ? "Supprimer" : "Remove"}</button>
                </div>
              )}
            </div>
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
              <ul className="hotel-owner-list">{(hotel.hotel_room_types || []).map((item) => (
                <li key={item.id}>
                  <div><strong>{item.name}</strong> · {item.total_rooms} {lang === "ar" ? "غرفة" : lang === "fr" ? "chambres" : "rooms"} · {item.price_per_night} {hotel.currency}
                    <button type="button" className="secondary" disabled={saving} onClick={() => beginRoomEdit("hotel_room_types", item)}>{lang === "ar" ? "تعديل التفاصيل" : lang === "fr" ? "Modifier" : "Edit details"}</button>
                    <button type="button" className="secondary" disabled={saving} onClick={() => updateRoomPrice("hotel_room_types", item)}>{lang === "ar" ? "تعديل الثمن" : lang === "fr" ? "Modifier le prix" : "Edit price"}</button>
                  </div>
                  {editingRoomId === `hotel_room_types:${item.id}` && (
                    <form className="hotel-room-edit-form" onSubmit={(event) => saveRoomEdit(event, "hotel_room_types", item)}>
                      <label>{lang === "ar" ? "اسم النوع" : lang === "fr" ? "Nom du type" : "Room type"}<input required value={roomEditDraft.name || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, name: event.target.value })} /></label>
                      <label>{lang === "ar" ? "السعة" : lang === "fr" ? "Capacité" : "Capacity"}<input type="number" min="1" required value={roomEditDraft.capacity || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, capacity: event.target.value })} /></label>
                      <label>{lang === "ar" ? "عدد الأسرّة" : lang === "fr" ? "Lits" : "Beds"}<input type="number" min="1" required value={roomEditDraft.beds || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, beds: event.target.value })} /></label>
                      <label>{lang === "ar" ? "الثمن الأساسي" : lang === "fr" ? "Prix de base" : "Base price"}<input type="number" min="0.01" step="0.01" required value={roomEditDraft.price_per_night || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, price_per_night: event.target.value })} /></label>
                      <label>{lang === "ar" ? "عدد الغرف" : lang === "fr" ? "Quantité" : "Room quantity"}<input type="number" min="1" required value={roomEditDraft.total_rooms || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, total_rooms: event.target.value })} /></label>
                      <label>{lang === "ar" ? "الوصف" : lang === "fr" ? "Description" : "Description"}<textarea value={roomEditDraft.description || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, description: event.target.value })} /></label>
                      <button className="primary" type="submit" disabled={saving}>{lang === "ar" ? "حفظ" : lang === "fr" ? "Enregistrer" : "Save"}</button>
                      <button type="button" className="secondary" onClick={() => setEditingRoomId("")}>{lang === "ar" ? "إلغاء" : lang === "fr" ? "Annuler" : "Cancel"}</button>
                    </form>
                  )}
                  <div className="hotel-owner-photo-grid">
                    {(item.photos || []).map((url) => <div className="hotel-owner-photo-item" key={url}><img src={url} alt={item.name} loading="lazy" /><button type="button" className="secondary" disabled={saving} onClick={() => removeRoomPhoto("hotel_room_types", item, url)}>{lang === "ar" ? "حذف" : lang === "fr" ? "Supprimer" : "Remove"}</button></div>)}
                  </div>
                  <label className="hotel-photo-upload">{lang === "ar" ? "صور هذا النوع من الغرف" : lang === "fr" ? "Photos de ce type de chambre" : "Photos for this room type"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={saving} onChange={(event) => addRoomPhotos("hotel_room_types", item, event)} />
                    <small>JPG, PNG ou WEBP · 10 MB max/photo</small>
                  </label>
                </li>
              ))}</ul>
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
              <ul className="hotel-owner-list">{(hotel.hotel_rooms || []).map((item) => (
                <li key={item.id}>
                  <div><strong>{item.room_number}</strong> · {item.capacity} {lang === "ar" ? "أشخاص" : lang === "fr" ? "pers." : "guests"} · {item.price_per_night} {hotel.currency} · {item.status}
                    <button type="button" className="secondary" disabled={saving} onClick={() => beginRoomEdit("hotel_rooms", item)}>{lang === "ar" ? "تعديل التفاصيل" : lang === "fr" ? "Modifier" : "Edit details"}</button>
                    <button type="button" className="secondary" disabled={saving} onClick={() => updateRoomPrice("hotel_rooms", item)}>{lang === "ar" ? "تعديل الثمن" : lang === "fr" ? "Modifier le prix" : "Edit price"}</button>
                    <button type="button" className="secondary" disabled={saving} onClick={() => toggleIndividualRoomStatus(item)}>{item.status === "available" ? (lang === "ar" ? "إيقاف مؤقت" : lang === "fr" ? "Maintenance" : "Set maintenance") : (lang === "ar" ? "إعادة التفعيل" : lang === "fr" ? "Réactiver" : "Reactivate")}</button>
                  </div>
                  {editingRoomId === `hotel_rooms:${item.id}` && (
                    <form className="hotel-room-edit-form" onSubmit={(event) => saveRoomEdit(event, "hotel_rooms", item)}>
                      <label>{lang === "ar" ? "رقم الغرفة" : lang === "fr" ? "Numéro" : "Room number"}<input required value={roomEditDraft.room_number || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, room_number: event.target.value })} /></label>
                      <label>{lang === "ar" ? "السعة" : lang === "fr" ? "Capacité" : "Capacity"}<input type="number" min="1" required value={roomEditDraft.capacity || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, capacity: event.target.value })} /></label>
                      <label>{lang === "ar" ? "عدد الأسرّة" : lang === "fr" ? "Lits" : "Beds"}<input type="number" min="1" required value={roomEditDraft.beds || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, beds: event.target.value })} /></label>
                      <label>{lang === "ar" ? "الثمن الأساسي" : lang === "fr" ? "Prix de base" : "Base price"}<input type="number" min="0.01" step="0.01" required value={roomEditDraft.price_per_night || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, price_per_night: event.target.value })} /></label>
                      <label>{lang === "ar" ? "الوصف" : lang === "fr" ? "Description" : "Description"}<textarea value={roomEditDraft.description || ""} onChange={(event) => setRoomEditDraft({ ...roomEditDraft, description: event.target.value })} /></label>
                      <button className="primary" type="submit" disabled={saving}>{lang === "ar" ? "حفظ" : lang === "fr" ? "Enregistrer" : "Save"}</button>
                      <button type="button" className="secondary" onClick={() => setEditingRoomId("")}>{lang === "ar" ? "إلغاء" : lang === "fr" ? "Annuler" : "Cancel"}</button>
                    </form>
                  )}
                  <div className="hotel-owner-photo-grid">
                    {(item.photos || []).map((url) => <div className="hotel-owner-photo-item" key={url}><img src={url} alt={item.room_number} loading="lazy" /><button type="button" className="secondary" disabled={saving} onClick={() => removeRoomPhoto("hotel_rooms", item, url)}>{lang === "ar" ? "حذف" : lang === "fr" ? "Supprimer" : "Remove"}</button></div>)}
                  </div>
                  <label className="hotel-photo-upload">{lang === "ar" ? "صور هذه الغرفة" : lang === "fr" ? "Photos de cette chambre" : "Photos for this room"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={saving} onChange={(event) => addRoomPhotos("hotel_rooms", item, event)} />
                    <small>JPG, PNG ou WEBP · 10 MB max/photo</small>
                  </label>
                </li>
              ))}</ul>
            </form>
          )}

          <section className="hotel-owner-form hotel-seasonal-rates">
            <div className="section-heading">
              <h3>{lang === "ar" ? "الأسعار الموسمية والعروض" : lang === "fr" ? "Tarifs saisonniers et offres" : "Seasonal prices & special offers"}</h3>
              <p>{lang === "ar" ? "حدد ثمن مختلف لفترة معينة؛ كيتحسب أوتوماتيكياً فالحجوزات الجديدة." : lang === "fr" ? "Définissez un tarif spécial sur une période. Il sera appliqué automatiquement aux nouvelles réservations." : "Set a special nightly price for a date range. It is automatically used for new bookings."}</p>
            </div>
            <form className="hotel-owner-grid" onSubmit={saveSeasonalRate}>
              <label>{lang === "ar" ? "الغرفة أو نوع الغرفة" : lang === "fr" ? "Chambre ou type" : "Room or room type"}
                <select required value={seasonalRateDraft.targetId} onChange={(event) => setSeasonalRateDraft({ ...seasonalRateDraft, targetId: event.target.value })}>
                  <option value="">{lang === "ar" ? "اختر" : lang === "fr" ? "Choisir" : "Choose"}</option>
                  {(hotel.hotel_room_types || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  {(hotel.hotel_rooms || []).map((item) => <option key={item.id} value={item.id}>{lang === "ar" ? "غرفة" : "Room"} {item.room_number}</option>)}
                </select>
              </label>
              <label>{lang === "ar" ? "اسم الموسم / العرض" : lang === "fr" ? "Nom de la période / offre" : "Season / offer name"}<input required value={seasonalRateDraft.name} onChange={(event) => setSeasonalRateDraft({ ...seasonalRateDraft, name: event.target.value })} placeholder={lang === "ar" ? "مثلاً: الصيف" : "e.g. Summer offer"} /></label>
              <label>{lang === "ar" ? "من تاريخ" : lang === "fr" ? "Date de début" : "Start date"}<input type="date" required value={seasonalRateDraft.start_date} onChange={(event) => setSeasonalRateDraft({ ...seasonalRateDraft, start_date: event.target.value })} /></label>
              <label>{lang === "ar" ? "إلى تاريخ (غير شامل)" : lang === "fr" ? "Date de fin (exclue)" : "End date (exclusive)"}<input type="date" required min={seasonalRateDraft.start_date || undefined} value={seasonalRateDraft.end_date} onChange={(event) => setSeasonalRateDraft({ ...seasonalRateDraft, end_date: event.target.value })} /></label>
              <label>{lang === "ar" ? "الثمن لكل ليلة" : lang === "fr" ? "Prix par nuit" : "Price per night"} ({hotel.currency})<input type="number" min="0.01" step="0.01" required value={seasonalRateDraft.price_per_night} onChange={(event) => setSeasonalRateDraft({ ...seasonalRateDraft, price_per_night: event.target.value })} /></label>
              <button className="primary" type="submit" disabled={saving}>{lang === "ar" ? "إضافة السعر" : lang === "fr" ? "Ajouter le tarif" : "Add seasonal price"}</button>
            </form>
            {seasonalRates.length === 0 ? <p className="hotel-feedback">{lang === "ar" ? "مازال ما ضفتي حتى سعر موسمي." : lang === "fr" ? "Aucun tarif saisonnier pour le moment." : "No seasonal prices yet."}</p> : (
              <ul className="hotel-owner-list">
                {seasonalRates.map((rate) => {
                  const target = (hotel.hotel_room_types || []).find((item) => item.id === rate.room_type_id)
                    || (hotel.hotel_rooms || []).find((item) => item.id === rate.hotel_room_id);
                  const targetName = target?.name || (target?.room_number ? `Room ${target.room_number}` : "");
                  return <li key={rate.id}>
                    <div><strong>{rate.name}</strong> · {targetName} · {rate.start_date} → {rate.end_date} · {rate.price_per_night} {hotel.currency}/night · {rate.is_active ? (lang === "ar" ? "نشط" : "Active") : (lang === "ar" ? "متوقف" : "Paused")}</div>
                    <div className="hotel-rate-actions">
                      <button type="button" className="secondary" disabled={saving} onClick={() => updateSeasonalRate(rate, { is_active: !rate.is_active })}>{rate.is_active ? (lang === "ar" ? "إيقاف" : lang === "fr" ? "Désactiver" : "Pause") : (lang === "ar" ? "تفعيل" : lang === "fr" ? "Activer" : "Activate")}</button>
                      <button type="button" className="secondary" disabled={saving} onClick={() => deleteSeasonalRate(rate)}>{lang === "ar" ? "حذف" : lang === "fr" ? "Supprimer" : "Delete"}</button>
                    </div>
                  </li>;
                })}
              </ul>
            )}
          </section>

          <div className="hotel-owner-form">
            <h3>{t.reservations || "Reservations"}</h3>
            {bookings.length === 0 ? <p>{t.noReservations || "No reservations yet."}</p> : (
              <>
                {renderBookingFilters(lang === "ar", lang === "en")}
                {filteredHotelBookings.length === 0 ? <p className="hotel-feedback">{lang === "ar" ? "ما كايناش حجوزات فهاد التصنيف." : lang === "en" ? "No reservations in this filter." : "Aucune réservation dans ce filtre."}</p> : (
              <div className="hotel-owner-bookings">
                {filteredHotelBookings.map((booking) => (
                  <article className="hotel-owner-booking" key={booking.id}>
                    <div><strong>{booking.check_in} → {booking.check_out}</strong><p>{booking.num_adults} {t.guests || "guests"} · {booking.num_rooms} {t.rooms || "rooms"} · {booking.total_price} {booking.currency}</p><small>{booking.guest_id.slice(0, 8)} · {booking.status}</small></div>
                    <div className="hotel-booking-actions">
                      {booking.status === "pending" && <><button type="button" className="primary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "accept")}>{t.accept || "Accept"}</button><button type="button" className="secondary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "reject")}>{t.reject || "Reject"}</button></>}
                      {booking.status === "accepted" && booking.check_in <= localDateString() && <button type="button" className="primary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "check_in")}>{lang === "ar" ? "تسجيل الدخول" : lang === "fr" ? "Enregistrer l’arrivée" : "Check in"}</button>}
                      {booking.status === "checked_in" && booking.check_out <= localDateString() && <button type="button" className="primary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "check_out")}>{lang === "ar" ? "تسجيل المغادرة" : lang === "fr" ? "Enregistrer le départ" : "Check out"}</button>}
                      {booking.status === "accepted" && <button type="button" className="secondary" disabled={bookingBusyId === booking.id} onClick={() => updateBooking(booking.id, "cancel")}>{t.cancel || "Cancel"}</button>}
                    </div>
                  </article>
                ))}
              </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
