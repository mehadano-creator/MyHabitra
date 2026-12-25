import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import "./PropertyReviewCenter.css";

const words = {
  fr: {title:"Évaluations",intro:"Partagez votre expérience après un séjour terminé.",pending:"Séjours à évaluer",empty:"Aucun séjour terminé à évaluer.",already:"Évaluation envoyée",rating:"Votre note",comment:"Votre commentaire",placeholder:"Décrivez votre expérience…",send:"Publier l’évaluation",sending:"Envoi…",saved:"Votre évaluation a été publiée.",error:"Impossible de traiter l’évaluation : ",ownerIntro:"Avis reçus sur vos logements",noReviews:"Aucun avis reçu pour le moment.",stay:"Séjour",refresh:"Actualiser"},
  en: {title:"Reviews",intro:"Share your experience after a completed stay.",pending:"Stays to review",empty:"No completed stays need a review.",already:"Review submitted",rating:"Your rating",comment:"Your comment",placeholder:"Describe your experience…",send:"Publish review",sending:"Submitting…",saved:"Your review has been published.",error:"Could not process the review: ",ownerIntro:"Reviews received for your rentals",noReviews:"No reviews received yet.",stay:"Stay",refresh:"Refresh"},
  ar: {title:"التقييمات",intro:"شارك تجربتك من بعد ما تسالي الإقامة.",pending:"إقامات خاصها تقييم",empty:"ما كايناش إقامة سالية خاصها تقييم.",already:"تم إرسال التقييم",rating:"التقييم ديالك",comment:"التعليق",placeholder:"وصف التجربة ديالك…",send:"نشر التقييم",sending:"جارٍ الإرسال…",saved:"تنشر التقييم ديالك بنجاح.",error:"ما قدرناش نعالجو التقييم: ",ownerIntro:"التقييمات اللي توصلات بها على مساكنك",noReviews:"ما توصلتي حتى تقييم دابا.",stay:"الإقامة",refresh:"تحديث"}
};

export default function PropertyReviewCenter({ user, audience = "customer", lang = "fr" }) {
  const t = words[lang] || words.fr;
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stays, setStays] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [drafts, setDrafts] = useState({});

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    setError("");
    try {
      if (audience === "host") {
        const { data: properties, error: propertiesError } = await supabase
          .from("properties").select("id,title,city").eq("owner_id", user.id)
          .is("owner_archived_at", null).limit(100);
        if (propertiesError) throw propertiesError;
        const results = await Promise.all((properties || []).map(async (property) => {
          const { data, error: reviewError } = await supabase.rpc("get_property_reviews", { p_property_id: String(property.id), p_limit: 20 });
          if (reviewError) throw reviewError;
          return (data || []).map((review) => ({ ...review, property_title: property.title, city: property.city }));
        }));
        setReviews(results.flat().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
        setStays([]);
      } else {
        const [{ data: bookings, error: bookingsError }, { data: myReviews, error: myReviewsError }] = await Promise.all([
          supabase.from("rental_bookings").select("id,property_id,check_in,check_out,status,created_at")
            .eq("tenant_id", user.id).eq("status", "completed").order("check_out", { ascending: false }).limit(50),
          supabase.rpc("get_my_property_reviews")
        ]);
        if (bookingsError) throw bookingsError;
        if (myReviewsError) throw myReviewsError;
        const propertyIds = [...new Set((bookings || []).map((item) => item.property_id))];
        const { data: properties, error: propertyError } = propertyIds.length
          ? await supabase.from("properties").select("id,title,city").in("id", propertyIds)
          : { data: [], error: null };
        if (propertyError) throw propertyError;
        const propertyMap = new Map((properties || []).map((item) => [String(item.id), item]));
        const reviewIds = new Set((myReviews || []).map((item) => item.booking_id));
        setStays((bookings || []).map((booking) => ({
          ...booking,
          property: propertyMap.get(String(booking.property_id)),
          reviewed: reviewIds.has(booking.id)
        })));
        setReviews(myReviews || []);
      }
    } catch (e) {
      setError(t.error + (e?.message || ""));
    } finally {
      setLoading(false);
    }
  }, [user?.id, audience, t.error]);

  useEffect(() => { load(); }, [load]);

  async function submit(bookingId) {
    const draft = drafts[bookingId] || { rating: "5", comment: "" };
    setSavingId(bookingId);
    setError("");
    setNotice("");
    const { error: submitError } = await supabase.rpc("submit_property_review", {
      p_booking_id: bookingId,
      p_rating: Number(draft.rating),
      p_comment: draft.comment.trim()
    });
    if (submitError) setError(t.error + submitError.message);
    else {
      setNotice(t.saved);
      setDrafts((current) => { const next = { ...current }; delete next[bookingId]; return next; });
      await load();
    }
    setSavingId("");
  }

  return (
    <section className="property-review-center" dir={lang === "ar" ? "rtl" : "ltr"}>
      <header><h3>{t.title}</h3><p>{audience === "host" ? t.ownerIntro : t.intro}</p><button type="button" onClick={load} disabled={loading}>{t.refresh}</button></header>
      {error && <p className="review-error" role="alert">{error}</p>}
      {notice && <p className="review-success" role="status">{notice}</p>}
      {loading ? <p>…</p> : audience === "host" ? (
        reviews.length ? <div className="property-review-list">{reviews.map((review, index) => (
          <article key={review.id || index}>
            <strong>{review.property_title || t.stay}</strong>
            <span className="review-stars" aria-label={String(review.rating) + "/5"}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
            <p>{review.comment}</p><small>{review.created_at ? new Date(review.created_at).toLocaleDateString() : ""} · {review.city || ""}</small>
          </article>
        ))}</div> : <p>{t.noReviews}</p>
      ) : (
        <>
          <h4>{t.pending}</h4>
          {stays.filter((stay) => !stay.reviewed).length ? stays.filter((stay) => !stay.reviewed).map((stay) => {
            const draft = drafts[stay.id] || { rating: "5", comment: "" };
            return <article className="property-review-form" key={stay.id}>
              <strong>{stay.property?.title || t.stay}</strong>
              <small>{stay.check_in} → {stay.check_out}</small>
              <label>{t.rating}<select value={draft.rating} onChange={(event) => setDrafts((current) => ({ ...current, [stay.id]: { ...draft, rating: event.target.value } }))}>{[5,4,3,2,1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}</select></label>
              <label>{t.comment}<textarea rows="3" maxLength="2000" value={draft.comment} placeholder={t.placeholder} onChange={(event) => setDrafts((current) => ({ ...current, [stay.id]: { ...draft, comment: event.target.value } }))} /></label>
              <button type="button" disabled={savingId === stay.id || !draft.comment.trim()} onClick={() => submit(stay.id)}>{savingId === stay.id ? t.sending : t.send}</button>
            </article>;
          }) : <p>{t.empty}</p>}
          {reviews.length > 0 && <div className="property-review-list"><h4>{t.already}</h4>{reviews.map((review) => <article key={review.booking_id}><span className="review-stars">{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</span><p>{review.comment}</p></article>)}</div>}
        </>
      )}
    </section>
  );
}
