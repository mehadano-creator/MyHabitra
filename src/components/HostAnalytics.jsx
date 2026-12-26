import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";
import "./HostAnalytics.css";

const copy = {
  fr: { title:"Statistiques de mes annonces", intro:"Suivez les consultations et les demandes de réservation de vos logements.", views:"Consultations uniques", bookings:"Demandes reçues", accepted:"Réservations acceptées", revenue:"Valeur des réservations acceptées", listing:"Annonce", city:"Ville", empty:"Aucune annonce active pour le moment.", error:"Impossible de charger les statistiques : ", refresh:"Actualiser", note:"Les consultations sont comptées une fois par visiteur connecté et par jour. Les montants sont indicatifs, pas des paiements encaissés." },
  en: { title:"My listing analytics", intro:"Track listing views and booking requests for your rentals.", views:"Unique views", bookings:"Booking requests", accepted:"Accepted bookings", revenue:"Accepted booking value", listing:"Listing", city:"City", empty:"No active listings yet.", error:"Could not load analytics: ", refresh:"Refresh", note:"Views count once per signed-in visitor per day. Amounts are indicative, not collected payments." },
  ar: { title:"إحصائيات إعلاناتي", intro:"تبع مشاهدات الإعلانات وطلبات الحجز ديال السكنات ديالك.", views:"مشاهدات فريدة", bookings:"طلبات الحجز", accepted:"حجوزات مقبولة", revenue:"القيمة الإجمالية للحجوزات المقبولة", listing:"الإعلان", city:"المدينة", empty:"ما عندك حتى إعلان نشط دابا.", error:"تعذر تحميل الإحصائيات: ", refresh:"تحديث", note:"المشاهدة كتتحسب مرة وحدة لكل زائر مسجل في اليوم. المبالغ تقديرية وماشي فلوس توصلتي بها." }
};

export default function HostAnalytics({ user, lang = "fr" }) {
  const t = copy[lang] || copy.fr;
  const [properties, setProperties] = useState([]);
  const [views, setViews] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const [p, v, b] = await Promise.all([
        supabase.from("properties").select("id,title,city,currency,price").eq("owner_id", user.id).is("owner_archived_at", null).order("created_at", { ascending:false }).limit(100),
        supabase.from("property_listing_views").select("property_id,viewed_on").order("viewed_on", { ascending:false }).limit(10000),
        supabase.rpc("get_owner_rental_bookings")
      ]);
      if (p.error) throw p.error;
      if (v.error) throw v.error;
      if (b.error) throw b.error;
      setProperties(p.data || []);
      setViews(v.data || []);
      setBookings(b.data || []);
    } catch (e) { setError(t.error + (e?.message || "")); }
    finally { setLoading(false); }
  }, [user?.id, t.error]);

  useEffect(() => { load(); }, [load]);

  const metrics = useMemo(() => {
    const ids = new Set(properties.map(p => String(p.id)));
    const ownViews = views.filter(v => ids.has(String(v.property_id)));
    const ownBookings = bookings.filter(b => ids.has(String(b.property_id)));
    const accepted = ownBookings.filter(b => ["accepted","completed"].includes(b.status));
    const currencies = {};
    accepted.forEach(b => { const currency = b.currency || "MAD"; currencies[currency] = (currencies[currency] || 0) + Number(b.total_price || 0); });
    const since = new Date(); since.setDate(since.getDate() - 29);
    return {
      views: ownViews.length,
      recentViews: ownViews.filter(v => new Date(v.viewed_on + "T00:00:00") >= since).length,
      requests: ownBookings.length,
      accepted: accepted.length,
      currencies,
      rows: properties.map(p => {
        const propertyBookings = ownBookings.filter(b => String(b.property_id) === String(p.id));
        const propertyAccepted = propertyBookings.filter(b => ["accepted","completed"].includes(b.status));
        return { ...p, views: ownViews.filter(v => String(v.property_id) === String(p.id)).length, requests: propertyBookings.length, accepted: propertyAccepted.length };
      })
    };
  }, [properties, views, bookings]);

  return <section className="host-analytics" dir={lang === "ar" ? "rtl" : "ltr"}>
    <header><div><h3>{t.title}</h3><p>{t.intro}</p></div><button type="button" onClick={load} disabled={loading}>{t.refresh}</button></header>
    {error && <p className="host-analytics-error" role="alert">{error}</p>}
    {loading ? <p>…</p> : properties.length ? <>
      <div className="host-analytics-cards">
        <article><small>{t.views}</small><strong>{metrics.views}</strong><span>{metrics.recentViews} · 30 j</span></article>
        <article><small>{t.bookings}</small><strong>{metrics.requests}</strong></article>
        <article><small>{t.accepted}</small><strong>{metrics.accepted}</strong></article>
        <article><small>{t.revenue}</small><strong>{Object.entries(metrics.currencies).map(([c,n]) => new Intl.NumberFormat(lang === "ar" ? "ar-MA" : "fr-FR", { maximumFractionDigits:0 }).format(n) + " " + c).join(" · ") || "—"}</strong></article>
      </div>
      <div className="host-analytics-list"><div className="host-analytics-row host-analytics-head"><strong>{t.listing}</strong><strong>{t.city}</strong><strong>{t.views}</strong><strong>{t.bookings}</strong><strong>{t.accepted}</strong></div>
        {metrics.rows.map(p => <div className="host-analytics-row" key={p.id}><strong>{p.title || "—"}</strong><span>{p.city || "—"}</span><span>{p.views}</span><span>{p.requests}</span><span>{p.accepted}</span></div>)}
      </div>
      <p className="host-analytics-note">{t.note}</p>
    </> : <p>{t.empty}</p>}
  </section>;
}
