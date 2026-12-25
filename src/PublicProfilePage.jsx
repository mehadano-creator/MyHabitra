import { useEffect, useState } from "react";
import "./PublicProfilePage.css";

export default function PublicProfilePage({ supabase, profileId, lang = "fr", onBack }) {
  const [profile, setProfile] = useState(null);
  const [listings, setListings] = useState([]);
  const [hotels, setHotels] = useState([]);
  const [hostRating, setHostRating] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const copy = lang === "ar"
    ? { back: "العودة", host: "مضيف", tenant: "مكتري", listings: "الإعلانات المنشورة", empty: "لا توجد إعلانات منشورة حالياً.", city: "المدينة غير محددة", unavailable: "هذا الملف الشخصي غير متاح.", loading: "جاري تحميل الصفحة...", verifiedHotel: "فندق موثّق", about: "نبذة عني", occupation: "المهنة", languages: "اللغات", rating: "تقييم المضيف", reviews: "تقييم", published: "إعلانات منشورة" }
    : lang === "de"
      ? { back: "Zurück", host: "Gastgeber", tenant: "Mieter", listings: "Veröffentlichte Angebote", empty: "Noch keine Angebote veröffentlicht.", city: "Standort nicht angegeben", unavailable: "Dieses Profil ist nicht verfügbar.", loading: "Profil wird geladen...", verifiedHotel: "Verifiziertes Hotel", about: "Über mich", occupation: "Beruf", languages: "Sprachen", rating: "Gastgeberbewertung", reviews: "Bewertungen", published: "veröffentlichte Angebote" }
      : lang === "es"
        ? { back: "Volver", host: "Anfitrión", tenant: "Inquilino", listings: "Alojamientos publicados", empty: "Todavía no hay alojamientos publicados.", city: "Ubicación no especificada", unavailable: "Este perfil no está disponible.", loading: "Cargando perfil...", verifiedHotel: "Hotel verificado", about: "Sobre mí", occupation: "Ocupación", languages: "Idiomas", rating: "Valoración del anfitrión", reviews: "reseñas", published: "anuncios publicados", gender: "Género" }
        : lang === "it"
          ? { back: "Indietro", host: "Host", tenant: "Inquilino", listings: "Alloggi pubblicati", empty: "Non ci sono ancora alloggi pubblicati.", city: "Località non specificata", unavailable: "Questo profilo non è disponibile.", loading: "Caricamento del profilo...", verifiedHotel: "Hotel verificato", about: "Su di me", occupation: "Professione", languages: "Lingue", rating: "Valutazione host", reviews: "recensioni", published: "annunci pubblicati", gender: "Genere" }
          : lang === "en"
            ? { back: "Back", host: "Host", tenant: "Renter", listings: "Published listings", empty: "No listings published yet.", city: "Location not specified", unavailable: "This profile is unavailable.", loading: "Loading profile...", verifiedHotel: "Verified hotel", about: "About me", occupation: "Occupation", languages: "Languages", rating: "Host rating", reviews: "reviews", published: "published listings", gender: "Gender" }
            : { back: "Retour", host: "Hôte", tenant: "Locataire", listings: "Annonces publiées", empty: "Aucune annonce publiée pour le moment.", city: "Ville non renseignée", unavailable: "Ce profil n’est pas disponible.", loading: "Chargement du profil...", verifiedHotel: "Hôtel vérifié", about: "À propos de moi", occupation: "Profession", languages: "Langues", rating: "Note de l’hôte", reviews: "avis", published: "annonces publiées", gender: "Genre" };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      setProfile(null);
      setListings([]);
      setHotels([]);
      setHostRating(null);
      if (!supabase || !profileId) {
        setError(copy.unavailable);
        setLoading(false);
        return;
      }
      try {
        const { data, error: profileError } = await supabase.rpc("get_public_profile", { p_user_id: profileId });
        if (profileError) throw profileError;
        const publicProfile = Array.isArray(data) ? data[0] : data;
        if (!publicProfile) throw new Error(copy.unavailable);
        if (!active) return;
        setProfile(publicProfile);
        if ((publicProfile.roles || []).includes("owner")) {
          const { data: propertyRows, error: propertyError } = await supabase
            .from("properties")
            .select("id, title, city, country, image, images, price, currency, rental_period, type, moderation_status, created_at")
            .eq("owner_id", profileId)
            .eq("type", "Rent")
            .eq("moderation_status", "published")
            .order("created_at", { ascending: false });
          if (propertyError) throw propertyError;
          if (active) setListings(propertyRows || []);
          const propertyIds = (propertyRows || []).map((item) => item.id).filter(Boolean);
          if (propertyIds.length) {
            const { data: summaries } = await supabase
              .from("property_review_summaries")
              .select("property_id, average_rating, review_count")
              .in("property_id", propertyIds);
            const validSummaries = (summaries || []).filter((item) => Number(item.review_count) > 0);
            const reviewCount = validSummaries.reduce((total, item) => total + Number(item.review_count || 0), 0);
            if (active && reviewCount > 0) {
              const weightedRating = validSummaries.reduce((total, item) => total + Number(item.average_rating || 0) * Number(item.review_count || 0), 0) / reviewCount;
              setHostRating({ average: weightedRating, count: reviewCount });
            }
          }
          const { data: hotelRows, error: hotelError } = await supabase
            .from("hotels")
            .select("id, name, city, country, category, description, verification_status")
            .eq("owner_id", profileId)
            .eq("verification_status", "verified")
            .order("created_at", { ascending: false });
          if (hotelError) throw hotelError;
          if (active) setHotels(hotelRows || []);
        }
      } catch (loadError) {
        if (active) setError(loadError?.message || copy.unavailable);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [supabase, profileId]);

  const isHost = (profile?.roles || []).includes("owner");
  return (
    <main className="public-profile-page" lang={({ ar: "ar", en: "en", fr: "fr", de: "de", es: "es", it: "it" })[lang] || "fr"} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div className="public-profile-shell">
        <button className="public-profile-back" type="button" onClick={onBack}>← {copy.back}</button>
        {loading ? <p className="public-profile-state">{copy.loading}</p> : error ? <p className="public-profile-state" role="alert">{error}</p> : profile ? (
          <>
            <section className="public-profile-hero">
              {profile.cover_url && <div className="public-profile-cover" style={{ backgroundImage: `url("${profile.cover_url}")` }} />}
              {profile.avatar_url ? <img className="public-profile-avatar" src={profile.avatar_url} alt="" /> : <div className="public-profile-avatar public-profile-avatar-fallback">{(profile.full_name || "?").slice(0, 1).toUpperCase()}</div>}
              <div className="public-profile-identity">
                <span className="public-profile-role">{isHost ? copy.host : copy.tenant}</span>
                <h1>{profile.full_name || (isHost ? copy.host : copy.tenant)}</h1>
                <p>{[profile.city, profile.country].filter(Boolean).join(", ") || copy.city}</p>
                {profile.occupation && <p className="public-profile-meta">{copy.occupation}: {profile.occupation}</p>}
                {profile.gender && <p className="public-profile-meta">{copy.gender}: {profile.gender === "male" ? (lang === "ar" ? "ذكر" : "Homme") : profile.gender === "female" ? (lang === "ar" ? "أنثى" : "Femme") : (lang === "ar" ? "آخر" : "Autre")}</p>}
                {profile.languages && <p className="public-profile-meta">{copy.languages}: {Array.isArray(profile.languages) ? profile.languages.join(", ") : profile.languages}</p>}
                {isHost && (hostRating || listings.length > 0) && (
                  <div className="public-profile-stats" aria-label={copy.rating}>
                    {hostRating && <span className="public-profile-rating"><strong>★ {hostRating.average.toFixed(1)}</strong> {hostRating.count} {copy.reviews}</span>}
                    {listings.length > 0 && <span>{listings.length} {copy.published}</span>}
                  </div>
                )}
                {profile.about_me && <section className="public-profile-bio" aria-label={copy.about}><h2>{copy.about}</h2><p>{profile.about_me}</p></section>}
              </div>
            </section>
            {isHost && (
              <section className="public-profile-listings">
                <h2>{copy.listings}</h2>
                {listings.length === 0 && hotels.length === 0 ? <p className="public-profile-state">{copy.empty}</p> : (
                  <div className="public-profile-grid">
                    {listings.map((item) => {
                      const imageUrl = item.image || (Array.isArray(item.images) ? item.images[0] : "");
                      return <article className="public-profile-listing" key={item.id}>
                        {imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : <div className="public-profile-listing-placeholder">LocaHome</div>}
                        <div><h3>{item.title}</h3><p>{[item.city, item.country].filter(Boolean).join(", ")}</p>{item.price != null && <strong>{Number(item.price).toLocaleString()} {item.currency || "MAD"}{item.rental_period ? ` / ${item.rental_period}` : ""}</strong>}</div>
                      </article>;
                    })}
                    {hotels.map((hotel) => (
                      <article className="public-profile-listing" key={`hotel-${hotel.id}`}>
                        <div className="public-profile-listing-placeholder">LocaHome · {hotel.category || "Hotel"}</div>
                        <div>
                          <h3>{hotel.name}</h3>
                          <p>{[hotel.city, hotel.country].filter(Boolean).join(", ")}</p>
                          <strong>{copy.verifiedHotel}</strong>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
