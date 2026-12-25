import { useMemo, useState } from "react";
import { supabase } from "../supabase";

function countUnits(start, end, period) {
  const days = Math.ceil((new Date(end + "T00:00:00") - new Date(start + "T00:00:00")) / 86400000);
  if (!Number.isFinite(days) || days <= 0) return 0;
  if (period === "daily") return days;
  if (period === "weekly") return Math.ceil(days / 7);
  if (period === "monthly") return Math.ceil(days / 30);
  if (period === "yearly") return Math.ceil(days / 365);
  return 0;
}

const today = new Date().toISOString().slice(0, 10);

export default function PropertyDetailModal({ property, user, onClose, onLogin }) {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const units = useMemo(() => countUnits(checkIn, checkOut, property.rental_period), [checkIn, checkOut, property.rental_period]);
  const total = units * Number(property.price || 0);
  const image = property.image || property.images?.[0];
  const currency = property.currency || "MAD";

  async function requestBooking(event) {
    event.preventDefault();
    setNotice("");
    if (!user) { onLogin(); return; }
    if (!units) { setNotice("Veuillez choisir des dates de séjour valides."); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("request_rental_booking", {
      p_property_id: property.id,
      p_check_in: checkIn,
      p_check_out: checkOut,
      p_message: message.trim() || null,
    });
    if (error) setNotice(error.message || "La demande n'a pas pu être envoyée.");
    else setNotice("Votre demande a été envoyée au propriétaire. Vous pouvez suivre son statut dans Mon espace.");
    setBusy(false);
  }

  return <div className="detail-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <button className="modal-close detail-close" onClick={onClose} aria-label="Fermer">×</button>
      {image ? <img className="detail-cover" src={image} alt={property.title} /> : <div className="detail-cover detail-empty">LocaHome</div>}
      <div className="detail-content">
        <span className="eyebrow">{property.property_type || "Location"} · {property.city || "Maroc"}</span>
        <h2 id="detail-title">{property.title}</h2>
        <p className="detail-description">{property.description || "Contactez le propriétaire pour obtenir davantage d'informations sur ce logement."}</p>
        <div className="detail-facts">
          {property.bedrooms != null && <span>{property.bedrooms} chambres</span>}
          {property.bathrooms != null && <span>{property.bathrooms} salles de bain</span>}
          {property.area != null && <span>{property.area} m²</span>}
          {property.is_verified && <span>✓ Annonce vérifiée</span>}
        </div>
        <div className="detail-price"><strong>{new Intl.NumberFormat("fr-FR").format(property.price || 0)} {currency}</strong><span>/ {property.rental_period || "période"}</span></div>
        <form className="booking-form" onSubmit={requestBooking}>
          <h3>Demander une réservation</h3>
          <div className="booking-date-grid">
            <label>Arrivée<input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} required /></label>
            <label>Départ<input type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required /></label>
          </div>
          <label>Message au propriétaire<textarea rows="3" maxLength="2000" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Présentez brièvement votre demande (facultatif)." /></label>
          {units > 0 && <div className="booking-total"><span>{units} × {new Intl.NumberFormat("fr-FR").format(property.price || 0)} {currency}</span><strong>{new Intl.NumberFormat("fr-FR").format(total)} {currency}</strong></div>}
          {notice && <p className="booking-notice" role="status">{notice}</p>}
          <button className="booking-submit" disabled={busy}>{busy ? "Envoi…" : user ? "Envoyer la demande" : "Connectez-vous pour réserver"}</button>
          <small>La réservation reste en attente jusqu'à la réponse du propriétaire. Aucun paiement n'est prélevé ici.</small>
        </form>
      </div>
    </section>
  </div>;
}
